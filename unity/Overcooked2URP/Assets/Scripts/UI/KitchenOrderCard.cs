using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    internal sealed class KitchenOrderCard
    {
        private static readonly Color Ink = new Color32(32, 65, 62, 255);
        private static readonly Color Amber = new Color32(126, 77, 26, 255);
        private static readonly Color Red = new Color32(146, 47, 37, 255);
        private static readonly Color Cream = new Color32(255, 247, 222, 255);
        private static readonly Color Paper = new Color32(243, 230, 200, 255);
        private static readonly Color Cell = new Color32(255, 247, 226, 255);
        private static readonly Color[] Headers = { Ink, Amber, Red };
        private static readonly Color[] Fills = { new Color32(43, 130, 102, 255),
            new Color32(213, 143, 47, 255), new Color32(199, 70, 49, 255) };
        private readonly Dictionary<string, Sprite> _menuArt;

        internal readonly RectTransform Root;
        private readonly Image _heading, _fill, _clockPanel;
        private readonly TextMeshProUGUI _remaining;
        private int _seconds = -1;
        private int _urgency = -1;

        internal KitchenOrderCard(RectTransform parent, Oc2AssetCatalog catalog, KitchenCourseSpec course,
            ActiveOrderTicket order, Dictionary<string, Sprite> menuArt)
        {
            _menuArt = menuArt;
            var recipe = order.recipe;
            var ingredients = Ingredients(recipe);
            float width = Mathf.Max(178f, 18f + 53f * ingredients.Count);
            Root = Oc2UiFactory.CreatePanel($"Order_{order.ticketId}", parent, null, Paper,
                new Vector2(width, 215f), Vector2.up, Vector2.up, Vector2.zero);
            Root.gameObject.AddComponent<CanvasGroup>();
            Root.GetComponent<Image>().raycastTarget = false;
            var shadow = Root.gameObject.AddComponent<Shadow>();
            shadow.effectColor = new Color(0.10f, 0.15f, 0.13f, .42f);
            shadow.effectDistance = new Vector2(1.5f, -3f);

            _heading = Panel("TicketHeading", Root, Ink, 0f, .81f, 1f, 1f);
            var name = Text("DishTitle", _heading.rectTransform, catalog, recipe.titleKo, 24f, Cream);
            name.rectTransform.offsetMin = new Vector2(6f, 1f);
            name.rectTransform.offsetMax = new Vector2(-6f, -1f);

            string finish = FinishStep(recipe);
            var art = Dish(recipe);
            string firstIcon = recipe.iconIds != null && recipe.iconIds.Length > 0 ? recipe.iconIds[0] : "plate";
            Icon("DishPlate", Root, art ?? catalog?.GetSprite(firstIcon), finish == null ? .06f : .025f,
                .474f, finish == null ? .94f : .71f, .797f);
            if (finish != null)
            {
                var stamp = Panel("FinishMethod", Root, Ink, .72f, .54f, .92f, .73f);
                Icon("Method", stamp.rectTransform, Art("op_" + finish), .12f, .14f, .88f, .86f);
            }

            var row = Panel("CellRow", Root, Paper, .035f, .16f, .965f, .466f);
            for (int i = 0; i < ingredients.Count; i++)
            {
                var ingredient = ingredients[i];
                float segment = 1f / ingredients.Count;
                var cell = Panel($"Cell_{i}", row.rectTransform, Cell, i * segment, 0f, (i + 1) * segment, 1f);
                cell.rectTransform.offsetMin = new Vector2(1.5f, 0f);
                cell.rectTransform.offsetMax = new Vector2(-1.5f, 0f);
                string input = ingredient.id switch { "cooked_beef" => "beef", "cooked_chicken" => "chicken", _ => ingredient.id };
                var ingredientArt = Art("raw_" + input) ?? catalog?.GetSprite(input);
                Icon("IngIcon", cell.rectTransform, ingredientArt, .045f, .37f, .955f, .98f);
                var method = Panel("Method", cell.rectTransform, Ink, 0f, 0f, 1f, .34f);
                Icon("StepIcon", method.rectTransform, Art("op_" + StepFor(ingredient, recipe, course)),
                    .12f, .07f, .88f, .93f);
                if (ingredient.count > 1)
                {
                    var count = Panel("Quantity", cell.rectTransform, Ink, .67f, .68f, 1f, 1f);
                    Text("Count", count.rectTransform, catalog, "×" + ingredient.count, 17f, Cream);
                }
            }

            _clockPanel = Panel("TimeLabel", Root, Ink, .024f, .027f, .385f, .14f);
            Icon("Clock", _clockPanel.rectTransform, Art("op_clock"), .025f, .18f, .28f, .84f);
            _remaining = Text("RemainingTime", _clockPanel.rectTransform, catalog, string.Empty, 18f, Cream);
            _remaining.rectTransform.anchorMin = new Vector2(.25f, 0f);
            var track = Panel("TimerBarBg", Root, new Color32(174, 163, 138, 255), .405f, .061f, .965f, .108f);
            _fill = Panel("Fill", track.rectTransform, Fills[0], 0f, 0f, 1f, 1f);
            _fill.sprite = catalog?.GetSprite("ui_solid");
            _fill.type = Image.Type.Filled;
            _fill.fillMethod = Image.FillMethod.Horizontal;
            Refresh(order);
        }

        internal void Refresh(ActiveOrderTicket order)
        {
            float ratio = Mathf.Clamp01(order.Ratio);
            int urgency = ratio > .5f ? 0 : ratio > .25f ? 1 : 2;
            if (_urgency != urgency)
            {
                _urgency = urgency;
                _heading.color = _clockPanel.color = Headers[urgency];
                _fill.color = Fills[urgency];
            }
            int seconds = Mathf.Max(0, Mathf.CeilToInt(order.remainingSeconds));
            if (_seconds != seconds)
            {
                _seconds = seconds;
                _remaining.text = $"{seconds / 60}:{seconds % 60:00}";
            }
            if (Mathf.Abs(_fill.fillAmount - ratio) >= 1f / 512f || (ratio == 0f && _fill.fillAmount > 0f))
                _fill.fillAmount = ratio;
        }

        internal static Dictionary<string, Sprite> LoadMenuArt()
        {
            var result = new Dictionary<string, Sprite>(StringComparer.Ordinal);
            foreach (var sprite in Resources.LoadAll<Sprite>("Sprites/service_menu"))
                result.Add(sprite.name, sprite);
            return result;
        }

        private Sprite Art(string name) => _menuArt.TryGetValue(name, out var result) ? result : null;

        private Sprite Dish(CourseRecipeSpec recipe)
        {
            if (recipe.requiredTokens == null) return null;
            var tokens = (string[])recipe.requiredTokens.Clone();
            Array.Sort(tokens, StringComparer.Ordinal);
            string key = string.Join("_", tokens).Replace(':', '-');
            if (key == "fish-chopped_nori-prepared_rice-cooked" &&
                recipe.recipeId?.IndexOf("maki", StringComparison.Ordinal) >= 0)
                return Art("fish_maki");
            return Art(key);
        }

        private sealed class Ingredient
        {
            internal string id, token;
            internal int count;
        }

        private static List<Ingredient> Ingredients(CourseRecipeSpec recipe)
        {
            var result = new List<Ingredient>();
            if (BeachProcessRules.IsSmoothieRecipe(recipe))
            {
                foreach (var item in recipe.ingredientCounts)
                    Add(item.ingredientId, null, item.count);
            }
            else if (recipe.iconIds != null)
            {
                for (int i = 0; i < recipe.iconIds.Length; i++)
                {
                    string id = recipe.iconIds[i];
                    // Some course definitions use the finished batter product as their only icon.
                    if (id.StartsWith("pancake", StringComparison.Ordinal) || id.StartsWith("cake_", StringComparison.Ordinal))
                    {
                        Add("flour", null, 1);
                        Add("egg", null, 1);
                        int separator = id.IndexOf('_');
                        if (separator >= 0) Add(id.Substring(separator + 1), null, 1);
                    }
                    else
                    {
                        string token = recipe.requiredTokens != null && i < recipe.requiredTokens.Length ? recipe.requiredTokens[i] : null;
                        Add(id, token, 1);
                    }
                }
            }
            return result;

            void Add(string id, string token, int count)
            {
                var existing = result.Find(entry => entry.id == id && entry.token == token);
                if (existing != null) existing.count += count;
                else result.Add(new Ingredient { id = id, token = token, count = count });
            }
        }

        private static string FinishStep(CourseRecipeSpec recipe)
        {
            if (BeachProcessRules.IsSmoothieRecipe(recipe)) return "blend";
            if (BeachProcessRules.IsKebabRecipe(recipe)) return "grill";
            if (WinterProcessRules.IsHotChocolateRecipe(recipe)) return "pot";
            var first = recipe.requiredTokens != null && recipe.requiredTokens.Length > 0 ? recipe.requiredTokens[0] : "";
            if (first.EndsWith(":steamed", StringComparison.Ordinal)) return "steam";
            if (first.StartsWith("pancake", StringComparison.Ordinal)) return "pan";
            if (first.StartsWith("cake_", StringComparison.Ordinal) || first.StartsWith("xmas_", StringComparison.Ordinal)
                || first == Oc2RecipeEngine.BakedCakeBase || first == Oc2RecipeEngine.BakedPizzaBase) return "oven";
            return null;
        }

        private static string StepFor(Ingredient ingredient, CourseRecipeSpec recipe, KitchenCourseSpec course)
        {
            if (BeachProcessRules.IsSmoothieRecipe(recipe) || BeachProcessRules.IsKebabRecipe(recipe)) return "chop";
            if (WinterProcessRules.IsHotChocolateRecipe(recipe))
                return ingredient.id == "chocolate" ? "chop" : ingredient.id == "milk" ? "pot" : "serve";
            string finish = FinishStep(recipe);
            if (finish == "steam") return recipe.requiredTokens[0].StartsWith("dumpling_", StringComparison.Ordinal)
                ? (ingredient.id == "flour" ? "mix" : "chop") : "chop";
            if (finish == "oven" || finish == "pan")
            {
                if (ingredient.id == "flour" || ingredient.id == "egg") return "mix";
                if (ingredient.id == "honey") return "mix";
            }
            string token = ingredient.token ?? "";
            if (token.EndsWith(":chopped", StringComparison.Ordinal)) return "chop";
            if (token == Oc2RecipeEngine.BakedPizzaBase) return "oven";
            if (token == "rice:cooked" || token == "pasta:cooked") return "pot";
            if (token == "potato:cooked") return "fry";
            if (token == "chicken:cooked" && Array.Exists(course.stations, s => s.kind == StationKind.Fryer)) return "fry";
            if (token.EndsWith(":cooked", StringComparison.Ordinal) && finish == null) return "pan";
            if ((finish == "oven" || finish == "pan") && ingredient.id is "chocolate" or "carrot" or "dried_fruit" or "orange" or "strawberry") return "chop";
            return "serve";
        }

        private static Image Panel(string name, RectTransform parent, Color color, float x1, float y1, float x2, float y2)
        {
            var rt = Oc2UiFactory.CreatePanel(name, parent, null, color, Vector2.zero,
                new Vector2(x1, y1), new Vector2(x2, y2), Vector2.zero);
            var image = rt.GetComponent<Image>();
            image.raycastTarget = false;
            return image;
        }

        private static void Icon(string name, RectTransform parent, Sprite sprite, float x1, float y1, float x2, float y2)
        {
            var icon = Panel(name, parent, Color.white, x1, y1, x2, y2);
            icon.sprite = sprite;
            icon.preserveAspect = true;
            icon.enabled = sprite != null;
        }

        private static TextMeshProUGUI Text(string name, RectTransform parent, Oc2AssetCatalog catalog, string value,
            float size, Color color)
        {
            var text = Oc2UiFactory.CreateText(name, parent, catalog, value, size, color, TextAlignmentOptions.Center, false);
            text.rectTransform.offsetMin = text.rectTransform.offsetMax = Vector2.zero;
            text.enableAutoSizing = true;
            text.fontSizeMin = size * .66f;
            text.fontSizeMax = size;
            text.raycastTarget = false;
            return text;
        }
    }
}
