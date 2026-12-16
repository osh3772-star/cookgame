using System;
using System.Collections.Generic;
using System.Linq;

namespace Overcooked
{
    public enum IngredientPrepState
    {
        Whole = 0,
        Chopped = 1,
        Cooked = 2,
        Prepared = 3, // instant ready like nori
        Burnt = 4,
        Mixed = 5, // mixer output (dimsum dough)
        Steamed = 6, // steamer output (dimsum / steamed fish)
        Blended = 7 // blender output (smoothie drink, served in a cup)
    }

    public enum HeldItemKind
    {
        Ingredient = 0,
        Plate = 1,
        Pot = 2,
        FireExtinguisher = 3,
        Pan = 4,
        FryBasket = 5,
        MixingBowl = 6,
        SteamerBasket = 7,
        // Beach processes (final QA step 6): the smoothie serving cup, the
        // blender's jug, the kebab skewer, and the two hand tools.
        Cup = 8,
        BlenderJug = 9,
        Skewer = 10,
        WaterGun = 11,
        Bellows = 12
    }

    [Serializable]
    public sealed class KitchenItemData
    {
        public HeldItemKind kind;
        public string ingredientId;
        public IngredientPrepState prepState;
        public bool isDirty;
        public bool isBurning;
        public float progress01; // Chopping / Cooking / Washing progress (0..1+)
        public List<string> platedTokens = new List<string>(); // sorted canonical tokens like "lettuce:chopped"
        public List<string> contentTokens = new List<string>(); // container contents (mixing bowl): sorted canonical tokens

        public bool IsEmptyPlate => kind == HeldItemKind.Plate && !isDirty && platedTokens.Count == 0;
        public bool HasFoodOnPlate => kind == HeldItemKind.Plate && !isDirty && platedTokens.Count > 0;
        public bool IsEmptyPot => kind == HeldItemKind.Pot && string.IsNullOrEmpty(ingredientId) && contentTokens.Count == 0;
        public bool IsEmptyPan => kind == HeldItemKind.Pan && string.IsNullOrEmpty(ingredientId);
        public bool IsEmptyFryBasket => kind == HeldItemKind.FryBasket && string.IsNullOrEmpty(ingredientId);
        public bool IsCookware => kind == HeldItemKind.Pot || kind == HeldItemKind.Pan || kind == HeldItemKind.FryBasket || kind == HeldItemKind.SteamerBasket;
        public bool IsEmptyCookware => IsCookware && string.IsNullOrEmpty(ingredientId);
        public bool IsEmptyMixingBowl => kind == HeldItemKind.MixingBowl && string.IsNullOrEmpty(ingredientId) && contentTokens.Count == 0;
        public bool HasMixedDough => kind == HeldItemKind.MixingBowl && !string.IsNullOrEmpty(ingredientId) && prepState == IngredientPrepState.Mixed;
        public bool IsEmptySteamerBasket => kind == HeldItemKind.SteamerBasket && string.IsNullOrEmpty(ingredientId);
        // Beach vessels (step 6): a cup is the smoothie serving vessel (the
        // drink rides in platedTokens as one blended token); a skewer is the
        // kebab assembly vessel (chopped tokens in platedTokens until the BBQ
        // flips them to cooked in place).
        public bool IsEmptyCup => kind == HeldItemKind.Cup && !isDirty && platedTokens.Count == 0;
        public bool HasDrinkInCup => kind == HeldItemKind.Cup && !isDirty && platedTokens.Count > 0;
        public bool IsEmptySkewer => kind == HeldItemKind.Skewer && platedTokens.Count == 0;
        public bool IsEmptyBlenderJug => kind == HeldItemKind.BlenderJug && string.IsNullOrEmpty(ingredientId) && contentTokens.Count == 0;
        public bool HasBlendedDrink => kind == HeldItemKind.BlenderJug && !string.IsNullOrEmpty(ingredientId) && prepState == IngredientPrepState.Blended;

        public static KitchenItemData CreateIngredient(string ingredientId, IngredientPrepState state)
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.Ingredient,
                ingredientId = ingredientId,
                prepState = state
            };
        }

        public static KitchenItemData CreatePlate(bool dirty = false)
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.Plate,
                isDirty = dirty
            };
        }

        public static KitchenItemData CreatePot()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.Pot,
                prepState = IngredientPrepState.Whole
            };
        }

        public static KitchenItemData CreatePan()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.Pan,
                prepState = IngredientPrepState.Whole
            };
        }

        public static KitchenItemData CreateFryBasket()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.FryBasket,
                prepState = IngredientPrepState.Chopped
            };
        }

        public static KitchenItemData CreateExtinguisher()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.FireExtinguisher
            };
        }

        public static KitchenItemData CreateMixingBowl()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.MixingBowl,
                prepState = IngredientPrepState.Whole
            };
        }

        public static KitchenItemData CreateSteamerBasket()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.SteamerBasket,
                prepState = IngredientPrepState.Whole
            };
        }

        public static KitchenItemData CreateCup(bool dirty = false)
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.Cup,
                isDirty = dirty
            };
        }

        public static KitchenItemData CreateBlenderJug()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.BlenderJug,
                prepState = IngredientPrepState.Whole
            };
        }

        public static KitchenItemData CreateSkewer()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.Skewer
            };
        }

        public static KitchenItemData CreateWaterGun()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.WaterGun
            };
        }

        public static KitchenItemData CreateBellows()
        {
            return new KitchenItemData
            {
                kind = HeldItemKind.Bellows
            };
        }

        /// <summary>
        /// CanonicalToken() == token without building the string (used by
        /// per-frame scans over every item in the kitchen).
        /// </summary>
        public bool CanonicalTokenEquals(string token)
        {
            if (token == null || ingredientId == null) return false;
            string suffix = PrepSuffix(prepState);
            int idLen = ingredientId.Length;
            return token.Length == idLen + 1 + suffix.Length
                && string.CompareOrdinal(token, 0, ingredientId, 0, idLen) == 0
                && token[idLen] == ':'
                && string.CompareOrdinal(token, idLen + 1, suffix, 0, suffix.Length) == 0;
        }

        public string CanonicalToken() => $"{ingredientId}:{PrepSuffix(prepState)}";

        private static string PrepSuffix(IngredientPrepState prepState)
        {
            return prepState switch
            {
                IngredientPrepState.Chopped => "chopped",
                IngredientPrepState.Cooked => "cooked",
                IngredientPrepState.Prepared => "prepared",
                IngredientPrepState.Burnt => "burnt",
                IngredientPrepState.Mixed => "mixed",
                IngredientPrepState.Steamed => "steamed",
                IngredientPrepState.Blended => "blended",
                _ => "whole"
            };
        }
    }

    [Serializable]
    public sealed class ActiveOrderTicket
    {
        public int ticketId;
        public CourseRecipeSpec recipe;
        public float remainingSeconds;
        public float maxSeconds;

        public float Ratio => maxSeconds > 0f ? Math.Max(0f, Math.Min(1f, remainingSeconds / maxSeconds)) : 0f;
    }

    public readonly struct DeliveryOutcome
    {
        public readonly bool accepted;
        public readonly int pointsAwarded;
        public readonly int tipPoints;
        public readonly string matchedRecipeTitleKo;
        public readonly int newMultiplier;

        public DeliveryOutcome(bool accepted, int pointsAwarded, int tipPoints, string titleKo, int mult)
        {
            this.accepted = accepted;
            this.pointsAwarded = pointsAwarded;
            this.tipPoints = tipPoints;
            matchedRecipeTitleKo = titleKo;
            newMultiplier = mult;
        }
    }

    /// <summary>
    /// Pure deterministic recipe plating, order queue, and star rating engine.
    /// Scoring follows the development reference: a three-part ledger (base meal
    /// points + tip points - expiry deductions, B section 9 / H section 3.1), a
    /// combo streak kept separate from the displayed tip multiplier (cap x4),
    /// a weighted order pool instead of sequential cycling, multiset ingredient
    /// matching (B section 6.1), and best-score order matching instead of strict
    /// oldest-first (H section 3.4).
    /// Covered directly by EditMode NUnit tests.
    /// </summary>
    public sealed class Oc2RecipeEngine
    {
        internal const string RawPizzaBase = "dough:whole";
        internal const string BakedPizzaBase = "dough:cooked";
        internal const string RawCakeBase = "flour:whole";
        internal const string BakedCakeBase = "flour:cooked";

        internal static string BakedOvenToken(string token) => token switch
        {
            RawPizzaBase => BakedPizzaBase,
            RawCakeBase => BakedCakeBase,
            _ => null
        };

        internal static string BurntOvenToken(string token) => token switch
        {
            BakedPizzaBase => "dough:burnt",
            BakedCakeBase => "flour:burnt",
            _ => null
        };

        internal static bool HasUnservableOvenBase(KitchenItemData plate)
            => plate.platedTokens.Any(token => BakedOvenToken(token) != null || token is "dough:burnt" or "flour:burnt");

        public KitchenCourseSpec Course { get; }
        public List<ActiveOrderTicket> ActiveOrders { get; } = new List<ActiveOrderTicket>();

        // ---- Score ledger (reference B section 9, H section 3.1) ----
        // The total is the sum of three independently accumulated ledgers, the
        // same shape as the original TeamScoreStats.GetTotalScore(): base meal
        // points + tip points - order-expiry deductions. No global multiplier is
        // ever applied on top of the total. Score floors at 0 for display/star
        // purposes; the ledgers themselves keep the raw sums.
        public int BaseScoreEarned { get; private set; }
        public int TipScoreEarned { get; private set; }
        public int ExpiryDeductions { get; private set; }
        public int Score => Math.Max(0, BaseScoreEarned + TipScoreEarned - ExpiryDeductions);

        // ---- Combo vs displayed tip multiplier (reference B section 9, H section 3.3) ----
        // The consecutive in-order serve count and the displayed tip multiplier
        // are separate values: the count keeps growing on a streak while the
        // displayed multiplier caps at MaxTipMultiplier (original MaxTipCombo = 4).
        public int ConsecutiveInOrderServes { get; private set; }
        public int TipMultiplier => Math.Min(MaxTipMultiplier, 1 + ConsecutiveInOrderServes);

        public int DeliveredCount { get; private set; }
        public int ExpiredCount { get; private set; }

        /// <summary>
        /// Raised once per accepted delivery, with the recipe that was
        /// served. Courses with a fixed designated order set (the World 6
        /// finale) track their pass condition from this event instead of
        /// polling the score, keeping the clear judgment separate from the
        /// score ledger.
        /// </summary>
        public event Action<CourseRecipeSpec> OrderServed;

        private const int MaxTipMultiplier = 4;
        // Order refill policy (web reference Story16StateEngine periodicOrderSpawn):
        // a fixed-interval spawner tops the board back up to MaxActiveOrders, and a
        // served ticket is replaced immediately. Refill never depends on how many
        // orders happen to be left, so the board cannot decay to a one-at-a-time
        // trickle during active play.
        private const int MaxActiveOrders = 4;
        private const float SpawnIntervalSeconds = 6f;
        // House tip table (2026-12-16 retune; not from the reference). The tip
        // now depends on how much of the order's time is left when it is
        // served, so serving fast pays more than serving late. The three
        // bands are the same three colour zones the order card already shows
        // (KitchenOrderCard: green above half, yellow above a quarter, red
        // below), so the colour the player sees is the tip they will get.
        // Each band is then multiplied by the combo tip multiplier (x1..x4).
        // The old flat value was 15 per step; the yellow band keeps roughly
        // that value, green pays more and red pays less.
        public const float TipFreshRatio = 0.5f;
        public const float TipLateRatio = 0.25f;
        public const int TipFreshPoints = 20;
        public const int TipMidPoints = 12;
        public const int TipLatePoints = 6;
        // Retained house value: the reference does NOT confirm the original's
        // expiry penalty value (H section 3.5), so it is kept unchanged.
        private const int ExpiryPenaltyPoints = 15;
        // Out-of-sequence serves advance the combo only while the matched order
        // is at least this fresh (retained house threshold, see DeliverPlate).
        private const float ComboAdvanceMinRatio = 0.45f;

        private int _nextTicketId = 1;
        private float _spawnAccumulator;
        private int _openingCursor;
        private bool _dealingOpeningOrders;
        private readonly Random _orderRng;
        private readonly List<CourseRecipeSpec> _orderBag = new List<CourseRecipeSpec>();

        public Oc2RecipeEngine(KitchenCourseSpec course)
        {
            Course = course ?? throw new ArgumentNullException(nameof(course));
            // Dedicated order-generation RNG, independent of any visual-effect
            // randomness (reference H section 4.4). The seed is fixed per course
            // so a round's order flow is reproducible, like the original's
            // preserved round RNG state.
            int seed = 0x0C02 ^ (course.stageId != null ? StableHash(course.stageId) : 0);
            _orderRng = new Random(seed);
            SeedInitialOrders();
        }

        // FNV-1a over the lower-cased id: string.GetHashCode is not
        // guaranteed stable across processes/platforms, so host and guest
        // would derive different order flows from the same stage id.
        private static int StableHash(string s)
        {
            unchecked
            {
                uint h = 2166136261u;
                foreach (char c in s)
                {
                    h ^= char.ToLowerInvariant(c);
                    h *= 16777619u;
                }
                return (int)h;
            }
        }

        public static IngredientPrepState DefaultCrateState(string ingredientId)
        {
            return ingredientId?.ToLowerInvariant() switch
            {
                "nori" or "tortilla" or "burger_bun" or "egg"
                    or "whipped_cream" or "marshmallow" => IngredientPrepState.Prepared,
                _ => IngredientPrepState.Whole
            };
        }

        public static bool CanChop(string ingredientId, IngredientPrepState state)
        {
            if (state != IngredientPrepState.Whole) return false;
            return ingredientId is "lettuce" or "tomato" or "cucumber" or "fish" or "shrimp"
                or "beef" or "chicken" or "potato" or "mushroom" or "cheese" or "carrot" or "chocolate"
                or "honey"
                or "strawberry" or "banana" or "pineapple" or "watermelon" or "pepperoni"
                or "dried_fruit" or "orange";
        }

        public static bool NeedsPotCooking(string ingredientId, IngredientPrepState state)
        {
            if (state != IngredientPrepState.Whole) return false;
            return string.Equals(ingredientId, "rice", StringComparison.OrdinalIgnoreCase)
                || string.Equals(ingredientId, "pasta", StringComparison.OrdinalIgnoreCase);
        }

        public static bool NeedsPanCooking(string ingredientId, IngredientPrepState state)
        {
            if (state != IngredientPrepState.Chopped) return false;
            return ingredientId?.ToLowerInvariant() is "tomato" or "beef" or "chicken" or "mushroom" or "shrimp" or "fish";
        }

        public static bool NeedsFryerCooking(string ingredientId, IngredientPrepState state)
        {
            if (state != IngredientPrepState.Chopped) return false;
            return ingredientId?.ToLowerInvariant() is "chicken" or "potato";
        }

        // ---- Dimsum process rules (mixer + steamer, Kevin family) ----
        // Reference R2.11: chopped fish steams directly with no mixer step; dumplings are
        // chopped filling + flour mixed into dough first, then steamed. Chopped filling on
        // its own must NOT steam, and flour never mixes into the steamed-fish path.
        // Dumpling fillings are beef, carrot and shrimp ONLY: fish + flour is a rejected
        // ("wrong") combination, so fish is never accepted as a mixer filling even though
        // chopped fish on its own is a valid steamer input.

        public const string MixerBinderIngredient = "flour";
        internal const string MixedDoughPrefix = "dumpling_";

        public static bool IsMixerFilling(string ingredientId, IngredientPrepState state)
        {
            if (state != IngredientPrepState.Chopped) return false;
            return ingredientId?.ToLowerInvariant() is "beef" or "carrot" or "shrimp";
        }

        // ---- Batter process rules (mixer -> pan / oven, Worlds 5-6) ----
        // Reference R2.9 / R2.10: pancake batter is flour + egg; cake batter is
        // flour + egg + one chopped extra (chocolate, carrot or honey — honey
        // goes through the chopping board like everything else, its prep step
        // is NOT skipped). The mixed result ids keep the two batters distinct
        // because the equipment compatibility differs (FOOD-013 / FOOD-014):
        // plain batter never enters the oven, and honey / carrot batter never
        // enters the pan. Chocolate batter is the one overlap: pan -> chocolate
        // pancake, oven -> chocolate cake.
        public const string PlainBatterId = "batter";
        public const string ChocolateBatterId = "batter_chocolate";
        public const string HoneyBatterId = "batter_honey";
        public const string CarrotBatterId = "batter_carrot";

        public static bool IsBatterId(string ingredientId) =>
            ingredientId is PlainBatterId or ChocolateBatterId or HoneyBatterId or CarrotBatterId
                or WinterProcessRules.CookieBatterId or WinterProcessRules.PuddingBatterId;

        public static bool IsPanBatter(string ingredientId, IngredientPrepState state) =>
            state == IngredientPrepState.Mixed && ingredientId is PlainBatterId or ChocolateBatterId;

        public static bool IsOvenBatter(string ingredientId, IngredientPrepState state) =>
            state == IngredientPrepState.Mixed && ingredientId is ChocolateBatterId or HoneyBatterId or CarrotBatterId
                or WinterProcessRules.CookieBatterId or WinterProcessRules.PuddingBatterId;

        public static bool IsBakedOvenDessert(string ingredientId) =>
            ingredientId != null && (ingredientId.StartsWith("cake_", StringComparison.Ordinal)
                || WinterProcessRules.IsWinterDessertResult(ingredientId));

        public static string PanResultForBatter(string ingredientId) => ingredientId switch
        {
            PlainBatterId => "pancake",
            ChocolateBatterId => "pancake_chocolate",
            _ => null
        };

        public static string OvenResultForBatter(string ingredientId) => ingredientId switch
        {
            ChocolateBatterId => "cake_chocolate",
            HoneyBatterId => "cake_honey",
            CarrotBatterId => "cake_carrot",
            WinterProcessRules.CookieBatterId => WinterProcessRules.CookieResultId,
            WinterProcessRules.PuddingBatterId => WinterProcessRules.PuddingResultId,
            _ => null
        };

        // Inverse lookups (step 6, for course-data verification): which batter
        // produces a given finished cake / pancake id.
        public static string OvenBatterForResult(string resultId) => resultId switch
        {
            "cake_chocolate" => ChocolateBatterId,
            "cake_honey" => HoneyBatterId,
            "cake_carrot" => CarrotBatterId,
            WinterProcessRules.CookieResultId => WinterProcessRules.CookieBatterId,
            WinterProcessRules.PuddingResultId => WinterProcessRules.PuddingBatterId,
            _ => null
        };

        public static string PanBatterForResult(string resultId) => resultId switch
        {
            "pancake" => PlainBatterId,
            "pancake_chocolate" => ChocolateBatterId,
            _ => null
        };

        private enum BowlSlot { None, Binder, Egg, Filling, Carrot, Extra, DriedFruit, Orange }

        private static BowlSlot BowlSlotOf(string ingredientId, IngredientPrepState state)
        {
            string id = ingredientId?.ToLowerInvariant();
            if (id == MixerBinderIngredient && state == IngredientPrepState.Whole) return BowlSlot.Binder;
            if (id == "egg" && state is IngredientPrepState.Prepared or IngredientPrepState.Whole) return BowlSlot.Egg;
            if (state != IngredientPrepState.Chopped) return BowlSlot.None;
            return id switch
            {
                "beef" or "shrimp" => BowlSlot.Filling,
                // Carrot is shared: a dumpling filling without egg, the cake
                // extra with egg. The bowl contents decide which role it plays.
                "carrot" => BowlSlot.Carrot,
                "chocolate" or "honey" => BowlSlot.Extra,
                "dried_fruit" => BowlSlot.DriedFruit,
                "orange" => BowlSlot.Orange,
                _ => BowlSlot.None
            };
        }

        public static bool CanAddToMixingBowl(KitchenItemData bowl, KitchenItemData ingredient)
        {
            if (bowl == null || ingredient == null) return false;
            if (bowl.kind != HeldItemKind.MixingBowl || ingredient.kind != HeldItemKind.Ingredient) return false;
            // Allow upgrading an already-mixed Christmas Cookie batter with chopped orange into Pudding batter!
            if (!string.IsNullOrEmpty(bowl.ingredientId))
            {
                return bowl.ingredientId == WinterProcessRules.CookieBatterId
                    && bowl.prepState == IngredientPrepState.Mixed
                    && string.Equals(ingredient.ingredientId, "orange", StringComparison.OrdinalIgnoreCase)
                    && ingredient.prepState == IngredientPrepState.Chopped;
            }
            if (bowl.contentTokens.Count >= 4) return false;

            string token = ingredient.CanonicalToken();
            if (bowl.contentTokens.Contains(token)) return false;

            var candidate = BowlSlotOf(ingredient.ingredientId, ingredient.prepState);
            if (candidate == BowlSlot.None) return false;

            bool hasBinder = false, hasEgg = false, hasFilling = false, hasCarrot = false, hasExtra = false;
            bool hasDriedFruit = false, hasOrange = false;
            foreach (var existing in bowl.contentTokens)
            {
                var parts = existing.Split(':');
                if (parts.Length != 2) return false;
                var prep = Enum.TryParse<IngredientPrepState>(parts[1], ignoreCase: true, out var parsed)
                    ? parsed : IngredientPrepState.Whole;
                switch (BowlSlotOf(parts[0], prep))
                {
                    case BowlSlot.Binder: hasBinder = true; break;
                    case BowlSlot.Egg: hasEgg = true; break;
                    case BowlSlot.Filling: hasFilling = true; break;
                    case BowlSlot.Carrot: hasCarrot = true; break;
                    case BowlSlot.Extra: hasExtra = true; break;
                    case BowlSlot.DriedFruit: hasDriedFruit = true; break;
                    case BowlSlot.Orange: hasOrange = true; break;
                    default: return false;
                }
            }

            bool hasWinterFruit = hasDriedFruit || hasOrange;
            // The dimsum family (binder + one filling), the batter family
            // (binder + egg + at most one extra), and the winter dessert family
            // (binder + egg + dried_fruit [+ orange]) never blend into each other.
            return candidate switch
            {
                BowlSlot.Binder => !hasBinder,
                BowlSlot.Egg => !hasEgg && !hasFilling,
                BowlSlot.Filling => !hasFilling && !hasCarrot && !hasExtra && !hasEgg && !hasWinterFruit,
                BowlSlot.Carrot => !hasCarrot && !hasFilling && !hasExtra && !hasWinterFruit,
                BowlSlot.Extra => !hasExtra && !hasCarrot && !hasFilling && !hasWinterFruit,
                BowlSlot.DriedFruit => !hasDriedFruit && !hasFilling && !hasCarrot && !hasExtra,
                BowlSlot.Orange => !hasOrange && !hasFilling && !hasCarrot && !hasExtra,
                _ => false
            };
        }

        public static bool TryAddToMixingBowl(KitchenItemData bowl, KitchenItemData ingredient)
        {
            if (!CanAddToMixingBowl(bowl, ingredient)) return false;
            // Upgrade mixed cookie batter -> re-enter mixing as 4-ingredient pudding bowl
            if (bowl.ingredientId == WinterProcessRules.CookieBatterId && bowl.prepState == IngredientPrepState.Mixed)
            {
                bowl.ingredientId = null;
                bowl.prepState = IngredientPrepState.Whole;
                bowl.progress01 = 0.5f;
                bowl.contentTokens.Clear();
                bowl.contentTokens.Add("dried_fruit:chopped");
                bowl.contentTokens.Add("egg:prepared");
                bowl.contentTokens.Add("flour:whole");
                bowl.contentTokens.Add("orange:chopped");
                bowl.contentTokens.Sort(StringComparer.Ordinal);
                return true;
            }
            bowl.contentTokens.Add(ingredient.CanonicalToken());
            bowl.contentTokens.Sort(StringComparer.Ordinal);
            return true;
        }

        public static bool IsMixComplete(KitchenItemData bowl)
        {
            return MixedResultIngredientId(bowl) != null;
        }

        /// <summary>
        /// The finished mix for the bowl's current contents: a dumpling dough
        /// (dimsum family), a batter (pancake / cake family), or a winter dessert
        /// batter (cookie / pudding), or null while incomplete or invalid.
        /// </summary>
        public static string MixedResultIngredientId(KitchenItemData bowl)
        {
            if (bowl == null || bowl.kind != HeldItemKind.MixingBowl) return null;
            if (bowl.contentTokens.Count < 2 || bowl.contentTokens.Count > 4) return null;
            bool hasBinder = false, hasEgg = false, hasDriedFruit = false, hasOrange = false;
            string fillingId = null, extraId = null;
            for (int t = 0; t < bowl.contentTokens.Count; t++)
            {
                // Parsed once per distinct token: the mixer asks this every frame.
                if (!TryParseBowlToken(bowl.contentTokens[t], out var slot, out var idLower)) return null;
                switch (slot)
                {
                    case BowlSlot.Binder: hasBinder = true; break;
                    case BowlSlot.Egg: hasEgg = true; break;
                    case BowlSlot.Filling: fillingId = idLower; break;
                    case BowlSlot.Carrot:
                        // Carrot fills whichever family the bowl is in.
                        if (fillingId == null) fillingId = "carrot";
                        else extraId = "carrot";
                        break;
                    case BowlSlot.Extra: extraId = idLower; break;
                    case BowlSlot.DriedFruit: hasDriedFruit = true; break;
                    case BowlSlot.Orange: hasOrange = true; break;
                    default: return null;
                }
            }
            if (!hasBinder) return null;
            if (hasDriedFruit || hasOrange)
            {
                // Winter desserts require flour + egg + dried_fruit (Cookie) and optionally + orange (Pudding).
                if (!hasEgg || !hasDriedFruit || fillingId != null || extraId != null) return null;
                return hasOrange ? WinterProcessRules.PuddingBatterId : WinterProcessRules.CookieBatterId;
            }
            if (hasEgg)
            {
                if (fillingId != null && fillingId != "carrot") return null;
                string extra = extraId ?? (fillingId == "carrot" ? "carrot" : null);
                return extra switch
                {
                    null => PlainBatterId,
                    "chocolate" => ChocolateBatterId,
                    "honey" => HoneyBatterId,
                    "carrot" => CarrotBatterId,
                    _ => null
                };
            }
            if (extraId != null) return null; // an extra without egg never sets
            if (fillingId == null) return null;
            if (!s_mixedDoughIds.TryGetValue(fillingId, out var doughId))
                s_mixedDoughIds[fillingId] = doughId = MixedDoughPrefix + fillingId;
            return doughId;
        }

        private readonly struct ParsedBowlToken
        {
            public readonly bool Ok;
            public readonly BowlSlot Slot;
            public readonly string IdLower;
            public ParsedBowlToken(bool ok, BowlSlot slot, string idLower) { Ok = ok; Slot = slot; IdLower = idLower; }
        }

        private static readonly Dictionary<string, ParsedBowlToken> s_bowlTokens = new Dictionary<string, ParsedBowlToken>(StringComparer.Ordinal);
        private static readonly Dictionary<string, string> s_mixedDoughIds = new Dictionary<string, string>(StringComparer.Ordinal);

        private static bool TryParseBowlToken(string token, out BowlSlot slot, out string idLower)
        {
            if (token == null) { slot = default; idLower = null; return false; }
            if (!s_bowlTokens.TryGetValue(token, out var parsed))
            {
                var parts = token.Split(':');
                if (parts.Length != 2)
                {
                    parsed = new ParsedBowlToken(false, default, null);
                }
                else
                {
                    var prep = Enum.TryParse<IngredientPrepState>(parts[1], ignoreCase: true, out var p)
                        ? p : IngredientPrepState.Whole;
                    parsed = new ParsedBowlToken(true, BowlSlotOf(parts[0], prep), parts[0].ToLowerInvariant());
                }
                if (s_bowlTokens.Count < 512) s_bowlTokens[token] = parsed;
            }
            slot = parsed.Slot;
            idLower = parsed.IdLower;
            return parsed.Ok;
        }

        public static string MixedDoughIngredientId(KitchenItemData bowl)
        {
            if (bowl == null || bowl.kind != HeldItemKind.MixingBowl || bowl.contentTokens.Count != 2) return null;
            string fillingId = null;
            bool hasBinder = false;
            foreach (var token in bowl.contentTokens)
            {
                var parts = token.Split(':');
                if (parts.Length != 2) return null;
                if (string.Equals(parts[0], MixerBinderIngredient, StringComparison.OrdinalIgnoreCase) && parts[1] == "whole")
                {
                    hasBinder = true;
                }
                else if (parts[1] == "chopped" && IsMixerFilling(parts[0], IngredientPrepState.Chopped))
                {
                    fillingId = parts[0].ToLowerInvariant();
                }
                else
                {
                    return null;
                }
            }
            return hasBinder && fillingId != null ? MixedDoughPrefix + fillingId : null;
        }

        public static bool NeedsSteaming(string ingredientId, IngredientPrepState state)
        {
            if (string.IsNullOrEmpty(ingredientId)) return false;
            // Dumpling dough (mixer output) steams into a finished dumpling.
            if (state == IngredientPrepState.Mixed)
            {
                return ingredientId.StartsWith(MixedDoughPrefix, StringComparison.OrdinalIgnoreCase);
            }
            // Chopped fish steams directly; chopped dumpling fillings must be mixed first.
            return state == IngredientPrepState.Chopped
                && string.Equals(ingredientId, "fish", StringComparison.OrdinalIgnoreCase);
        }

        public static bool IsPlatableCookedState(IngredientPrepState state)
        {
            return state == IngredientPrepState.Cooked || state == IngredientPrepState.Steamed;
        }

        public bool CanPlateToken(List<string> currentTokens, string candidateToken)
        {
            if (string.IsNullOrEmpty(candidateToken) || currentTokens == null) return false;
            if ((BakedOvenToken(candidateToken) == null && candidateToken.EndsWith(":whole", StringComparison.OrdinalIgnoreCase)) ||
                candidateToken.EndsWith(":burnt", StringComparison.OrdinalIgnoreCase) ||
                candidateToken.EndsWith(":mixed", StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }
            if (currentTokens.Any(token => BurntOvenToken(token) != null || token is "dough:burnt" or "flour:burnt")) return false;

            // Only accept ingredients that keep the plate a valid sub-multiset of
            // at least one course recipe. Duplicate tokens are allowed whenever a
            // recipe needs the same ingredient more than once: ingredient lists
            // are multisets with quantities, not sets (reference B section 6.1).
            var candidateSet = new List<string>(currentTokens) { candidateToken };
            for (int i = 0; i < candidateSet.Count; i++)
                candidateSet[i] = BakedOvenToken(candidateSet[i]) ?? candidateSet[i];
            return Course.recipes.Any(r => IsSubMultisetOf(candidateSet, r.requiredTokens));
        }

        public bool CanBakePizza(KitchenItemData plate)
            => plate != null && plate.platedTokens.Contains(RawPizzaBase) && CanBakePlate(plate);

        public bool CanBakePlate(KitchenItemData plate)
        {
            if (plate == null || !plate.HasFoodOnPlate || !plate.platedTokens.Any(token => BakedOvenToken(token) != null)) return false;
            var baked = plate.platedTokens.Select(token => BakedOvenToken(token) ?? token).ToList();
            return Course.recipes.Any(r => baked.Count == r.requiredTokens.Length && IsSubMultisetOf(baked, r.requiredTokens));
        }

        public bool TryAddIngredientToPlate(KitchenItemData plate, KitchenItemData ingredient)
        {
            if (plate == null || ingredient == null) return false;
            if (plate.kind != HeldItemKind.Plate || plate.isDirty) return false;
            if (ingredient.kind != HeldItemKind.Ingredient) return false;

            string token = ingredient.CanonicalToken();
            if (!CanPlateToken(plate.platedTokens, token)) return false;

            plate.platedTokens.Add(token);
            plate.platedTokens.Sort(StringComparer.Ordinal);
            return true;
        }

        // Active order menu: the full course recipe list by default. Wave-based
        // courses (the World 6 finale) narrow it per wave via SelectOrderMenu;
        // tickets already issued are unaffected. Ported from the World 6 copy's
        // engine onto this build's weighted-bag order pool.
        private CourseRecipeSpec[] _orderMenu;

        private CourseRecipeSpec[] OrderMenu => _orderMenu ?? Course.recipes;

        internal void SelectOrderMenu(CourseRecipeSpec[] menu)
        {
            _orderMenu = menu;
            _orderBag.Clear();
            _openingCursor = 0;
        }

        public void SeedInitialOrders()
        {
            ActiveOrders.Clear();
            _orderBag.Clear();
            // Opening orders follow the course's fixed opening sequence: some
            // opening orders are fixed in the original (reference B section 8.3),
            // so the first tickets are dealt in course order; everything after
            // that is drawn from the weighted order pool.
            _dealingOpeningOrders = true;
            _openingCursor = 0;
            SpawnNextOrder();
            SpawnNextOrder();
            SpawnNextOrder();
            _dealingOpeningOrders = false;
            _spawnAccumulator = 0f;
        }

        public void Tick(float dt, out bool spawnedNewOrder, out bool expiredAnyOrder)
        {
            spawnedNewOrder = false;
            expiredAnyOrder = false;

            for (int i = ActiveOrders.Count - 1; i >= 0; i--)
            {
                ActiveOrders[i].remainingSeconds -= dt;
                if (ActiveOrders[i].remainingSeconds <= 0f)
                {
                    ActiveOrders.RemoveAt(i);
                    ExpiredCount++;
                    // Expiry is its own ledger entry, separate from wrong-dish
                    // rejection (reference H sections 3.1 and 3.5), and it breaks
                    // the combo streak.
                    ExpiryDeductions += ExpiryPenaltyPoints;
                    ConsecutiveInOrderServes = 0;
                    expiredAnyOrder = true;
                }
            }

            // Fixed-interval top-up (web reference Story16StateEngine
            // periodicOrderSpawn): every SpawnIntervalSeconds, deal one more
            // ticket while the board is below MaxActiveOrders. The cadence is
            // independent of serves and expiries, so the board always refills
            // back to the cap.
            _spawnAccumulator += dt;
            while (_spawnAccumulator >= SpawnIntervalSeconds)
            {
                _spawnAccumulator -= SpawnIntervalSeconds;
                if (ActiveOrders.Count < MaxActiveOrders)
                {
                    SpawnNextOrder();
                    spawnedNewOrder = true;
                }
            }
        }

        /// <summary>
        /// Online guest: mirrors the host's order board and score ledger. The guest
        /// never ticks, serves or expires orders itself; ticket objects are kept by
        /// id so the HUD's ticket views stay put between snapshots.
        /// </summary>
        public void ApplyOnlineSnapshot(int baseScore, int tipScore, int expiryDeductions, int consecutiveServes,
            int delivered, int expired, List<(int ticketId, string recipeId, float remaining, float max)> orders)
        {
            BaseScoreEarned = baseScore;
            TipScoreEarned = tipScore;
            ExpiryDeductions = expiryDeductions;
            ConsecutiveInOrderServes = consecutiveServes;
            DeliveredCount = delivered;
            ExpiredCount = expired;

            var previous = new List<ActiveOrderTicket>(ActiveOrders);
            ActiveOrders.Clear();
            for (int i = 0; i < orders.Count; i++)
            {
                var o = orders[i];
                ActiveOrderTicket ticket = null;
                for (int k = 0; k < previous.Count; k++)
                    if (previous[k].ticketId == o.ticketId) { ticket = previous[k]; break; }
                if (ticket == null)
                {
                    var spec = FindRecipe(o.recipeId);
                    if (spec == null) continue;
                    ticket = new ActiveOrderTicket { ticketId = o.ticketId, recipe = spec };
                }
                ticket.remainingSeconds = o.remaining;
                ticket.maxSeconds = o.max;
                ActiveOrders.Add(ticket);
            }
        }

        /// <summary>Online guest: order timers run down locally between host snapshots (display only, no expiry).</summary>
        public void AdvanceOnlineOrderTimers(float dt)
        {
            for (int i = 0; i < ActiveOrders.Count; i++)
                ActiveOrders[i].remainingSeconds = Math.Max(0f, ActiveOrders[i].remainingSeconds - dt);
        }

        private CourseRecipeSpec FindRecipe(string recipeId)
        {
            if (string.IsNullOrEmpty(recipeId)) return null;
            var all = Course.recipes;
            if (all != null)
                for (int i = 0; i < all.Length; i++)
                    if (all[i] != null && all[i].recipeId == recipeId) return all[i];
            var menu = OrderMenu;
            if (menu != null)
                for (int i = 0; i < menu.Length; i++)
                    if (menu[i] != null && menu[i].recipeId == recipeId) return menu[i];
            return null;
        }

        public ActiveOrderTicket SpawnNextOrder()
        {
            var menu = OrderMenu;
            if (menu == null || menu.Length == 0) return null;
            var spec = _dealingOpeningOrders
                ? menu[_openingCursor++ % menu.Length]
                : DrawFromOrderBag();
            if (spec == null) return null;
            var ticket = new ActiveOrderTicket
            {
                ticketId = _nextTicketId++,
                recipe = spec,
                remainingSeconds = spec.orderDuration,
                maxSeconds = spec.orderDuration
            };
            ActiveOrders.Add(ticket);
            return ticket;
        }

        // Weighted order pool (reference B section 8.3 weightedPool policy;
        // H sections 3.2 and 4.4): every recipe enters the bag once per
        // CourseRecipeSpec.orderWeight (the original RecipeList.Entry carries
        // m_weight for exactly this) and tickets are drawn without replacement;
        // the bag is refilled and reshuffled when it runs out. The original's
        // exact selection algorithm is not confirmed by the public-code survey,
        // so the policy is kept in this one replaceable method instead of being
        // spread across the spawn sites.
        private CourseRecipeSpec DrawFromOrderBag()
        {
            if (_orderBag.Count == 0)
            {
                if (OrderMenu == null) return null;
                foreach (var recipe in OrderMenu)
                {
                    if (recipe == null) continue;
                    int copies = Math.Max(1, recipe.orderWeight);
                    for (int i = 0; i < copies; i++) _orderBag.Add(recipe);
                }
                // Fisher-Yates shuffle driven by the dedicated order RNG.
                for (int i = _orderBag.Count - 1; i > 0; i--)
                {
                    int j = _orderRng.Next(i + 1);
                    var tmp = _orderBag[i];
                    _orderBag[i] = _orderBag[j];
                    _orderBag[j] = tmp;
                }
            }
            int last = _orderBag.Count - 1;
            var drawn = _orderBag[last];
            _orderBag.RemoveAt(last);
            return drawn;
        }

        public DeliveryOutcome DeliverPlate(IReadOnlyList<string> platedTokens)
        {
            if (platedTokens == null || platedTokens.Count == 0)
            {
                ConsecutiveInOrderServes = 0;
                return new DeliveryOutcome(false, 0, 0, string.Empty, TipMultiplier);
            }

            int matchIndex = FindBestOrderIndex(platedTokens);
            if (matchIndex < 0)
            {
                // Plated a valid course dish not currently queued, or a wrong
                // dish: rejected and the combo streak breaks. A wrong serve is a
                // separate event from order expiry and carries no score
                // deduction of its own (reference H section 3.5).
                ConsecutiveInOrderServes = 0;
                return new DeliveryOutcome(false, 0, 0, string.Empty, TipMultiplier);
            }

            var order = ActiveOrders[matchIndex];
            int tip = ComputeTipPoints(order, TipMultiplier);
            int total = order.recipe.basePoints + tip;
            BaseScoreEarned += order.recipe.basePoints;
            TipScoreEarned += tip;
            DeliveredCount++;

            // Combo advance rule (retained house rule: the reference confirms
            // the combo state exists separately from the displayed multiplier
            // and that the multiplier caps at 4, but it does not confirm the
            // original's exact update timing, H section 3.3). Serving the front
            // order (ServeInSequence) always advances the streak; serving a
            // later order (ServeOutOfSequence) advances it only while that
            // order is still fresh.
            bool inSequence = matchIndex == 0;
            if (inSequence || order.Ratio > ComboAdvanceMinRatio)
            {
                ConsecutiveInOrderServes++;
            }

            string title = order.recipe.titleKo;
            var servedRecipe = order.recipe;
            ActiveOrders.RemoveAt(matchIndex);
            // A served ticket is replaced immediately (below the cap); the Tick
            // spawner then tops the board back up on its fixed cadence.
            if (ActiveOrders.Count < MaxActiveOrders) SpawnNextOrder();
            OrderServed?.Invoke(servedRecipe);
            return new DeliveryOutcome(true, total, tip, title, TipMultiplier);
        }

        // Order matching is NOT strictly oldest-first in the original
        // (reference H section 3.4): once an order has expired, the next serving
        // of the same dish can correspond to a higher-scoring order instead of
        // the oldest one (the AlwaysServeOldestOrder mod exists precisely to
        // override that native behaviour, B section 8.1). Among the active
        // orders that exactly match the plated dish, this picks the one whose
        // correspondence scores highest: the order with the most remaining
        // time, because the tip grows with remaining time. Ties keep the
        // oldest order so the choice stays deterministic. The finer detail of
        // the native policy is unconfirmed, so it stays isolated here.
        private int FindBestOrderIndex(IReadOnlyList<string> platedTokens)
        {
            int bestIndex = -1;
            float bestRatio = -1f;
            for (int i = 0; i < ActiveOrders.Count; i++)
            {
                var order = ActiveOrders[i];
                if (!ExactMatch(platedTokens, order.recipe.requiredTokens)) continue;
                if (order.Ratio > bestRatio)
                {
                    bestRatio = order.Ratio;
                    bestIndex = i;
                }
            }
            return bestIndex;
        }

        // Tip for one delivery, kept separate from the recipe's base points
        // (reference H section 3.1). The reference confirms the original's base
        // tip is tied to the order's remaining time (H section 3.2) and that
        // the tip multiplier is a separate team state capped at 4 (H section
        // 3.3); the exact function was not confirmed, so this uses the house
        // band table above: base tip from the order's remaining-time band,
        // times the displayed multiplier at the moment of serving.
        private static int ComputeTipPoints(ActiveOrderTicket order, int tipMultiplier)
        {
            return TipBaseForRatio(order != null ? order.Ratio : 0f) * tipMultiplier;
        }

        /// <summary>
        /// Base tip (before the combo multiplier) for an order served with
        /// <paramref name="remainingRatio"/> of its time left. Bands match
        /// the order card colours: above TipFreshRatio (green) pays
        /// TipFreshPoints, above TipLateRatio (yellow) pays TipMidPoints,
        /// anything later (red) pays TipLatePoints.
        /// </summary>
        public static int TipBaseForRatio(float remainingRatio)
        {
            if (remainingRatio > TipFreshRatio) return TipFreshPoints;
            if (remainingRatio > TipLateRatio) return TipMidPoints;
            return TipLatePoints;
        }

        public int ComputeStars()
        {
            return ComputeStars(1);
        }

        /// <summary>
        /// Star rating for a specific human player count. Uses the course's
        /// evidenced per-player-count thresholds when an entry exists for the
        /// count, otherwise the legacy single thresholds (see
        /// KitchenCourseSpec.GetStarThresholds).
        /// </summary>
        public int ComputeStars(int playerCount)
        {
            var t = Course.GetStarThresholds(playerCount);
            if (t.star4 > 0 && Score >= t.star4) return 4;
            if (Score >= t.star3) return 3;
            if (Score >= t.star2) return 2;
            if (Score >= t.star1) return 1;
            return 0;
        }

        // Multiset subset: every occurrence in `subset` must consume a distinct
        // matching occurrence in `superset`, so duplicates on either side are
        // counted, not just detected (reference B section 6.1).
        private static bool IsSubMultisetOf(IReadOnlyList<string> subset, IReadOnlyList<string> superset)
        {
            if (subset.Count > superset.LengthCountSafe()) return false;
            var remaining = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < superset.Count; i++)
            {
                remaining.TryGetValue(superset[i], out int n);
                remaining[superset[i]] = n + 1;
            }
            foreach (var item in subset)
            {
                if (!remaining.TryGetValue(item, out int n) || n <= 0) return false;
                remaining[item] = n - 1;
            }
            return true;
        }

        private static bool ExactMatch(IReadOnlyList<string> a, IReadOnlyList<string> b)
        {
            if (a.Count != b.Count) return false;
            var sa = a.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToArray();
            var sb = b.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToArray();
            for (int i = 0; i < sa.Length; i++)
            {
                if (!string.Equals(sa[i], sb[i], StringComparison.OrdinalIgnoreCase)) return false;
            }
            return true;
        }
    }

    internal static class ReadOnlyListExtensions
    {
        public static int LengthCountSafe<T>(this IReadOnlyList<T> list) => list?.Count ?? 0;
    }
}
