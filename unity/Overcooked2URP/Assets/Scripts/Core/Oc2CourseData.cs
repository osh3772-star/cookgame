using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    public enum KitchenTheme
    {
        Castle = 0,
        Bistro = 1,
        SkyBalloon = 2,
        WatersidePier = 3,
        NightSushiMarket = 4,
        ConveyorBistro = 5,
        SkyGondola = 6,
        RiverRafts = 7,
        SkyGondola22 = 8,
        SkyShuttle23 = 9,
        MineChasm = 10,
        CrystalMine = 11,
        MineTurntable = 12,
        CityMarket = 13,
        // World 4 (story-4-1 .. story-4-6), built by SwampWorldCourses / Kitchen/World4
        CityRoadSushi = 40,
        SwampRafts = 41,
        SwampCamp = 42,
        SwampRiver = 43,
        SushiCross = 44,
        MineDiner = 45,
        World3Castle = 14,
        World3Water = 15,
        World5 = 50,
        World6 = 60,
        Kevin = 70,
        Beach = 80,
        WinterMarket = 90,
        WinterWonderland = 91
    }

    public enum StationKind
    {
        Counter = 0,
        Crate = 1,
        ChoppingBoard = 2,
        StovePot = 3,
        ServingPass = 4,
        PlateReturn = 5,
        Sink = 6,
        TrashBin = 7,
        StovePan = 8,
        Fryer = 9,
        PizzaOven = 10,
        Mixer = 11,
        Steamer = 12,
        // Final QA step 4: a platform control lever. A chef standing at the
        // lever drives the linked moving platform with movement input instead
        // of walking (see IJoystickRig). Appended at the end so existing
        // serialized kind values never shift.
        Joystick = 13,
        // Beach processes (final QA step 6): smoothie blender, BBQ grill and
        // the skewer stand that hands out empty skewers like a crate.
        Blender = 14,
        Barbecue = 15,
        SkewerStand = 16,
        // Winter seasonal expansion (2026-11-29): topping dispenser (whipped cream /
        // marshmallow), push button pedestal (table swap / cannon launch), wearable
        // ingredient backpack stand (xmas-08), and chef cannon (xmas-10).
        ToppingStation = 17,
        WinterButton = 18,
        BackpackStand = 19,
        ChefCannon = 20
    }

    /// <summary>
    /// One ingredient line of a quantity recipe (development reference R3.1:
    /// recipe ingredients are a Map&lt;ingredientId, count&gt;, never a set -
    /// a strawberry smoothie needs three strawberries). Used by the blender
    /// process, whose jug contents are matched against these counts expanded
    /// to chopped tokens.
    /// </summary>
    [Serializable]
    public sealed class RecipeIngredientCount
    {
        public string ingredientId;
        public int count;
    }

    [Serializable]
    public sealed class FloorBeltSpec
    {
        public string beltId;
        public Vector3 center;
        public Vector2 halfSize;
        public Vector2 velocity;
    }

    [Serializable]
    public sealed class CourseRecipeSpec
    {
        public string recipeId;
        public string titleKo;
        public string[] requiredTokens; // e.g. "lettuce:chopped", "rice:cooked", "pasta:cooked", "tomato:cooked"
        public string[] iconIds;
        public int basePoints;
        public float orderDuration;
        // Order-generation weight, mirroring the original RecipeList.Entry.m_weight
        // (development reference H section 3.2). Kept at the default of 1 for every
        // current course because per-recipe weights are not part of the reference
        // data we have; the engine's order pool reads this field.
        public int orderWeight = 1;
        /// <summary>
        /// Quantity definition for process recipes whose served token is a
        /// single product (smoothies: requiredTokens is the one blended drink
        /// token, ingredientCounts lists the fruit that must enter the
        /// blender). Null for ordinary plate recipes, whose requiredTokens
        /// already carry the multiset.
        /// </summary>
        public RecipeIngredientCount[] ingredientCounts;
    }

    [Serializable]
    public sealed class CourseStationSpec
    {
        public string stationId;
        public string labelKo;
        public StationKind kind;
        public Vector3 position;
        public float yawDeg;
        public string crateIngredient;
        public bool startsWithPlate;
        public bool startsWithPot;
        public bool startsWithPan;
        public bool startsWithFryBasket;
        public bool startsWithExtinguisher;
        public bool startsWithMixingBowl;
        public bool startsWithSteamerBasket;
        // Beach processes (final QA step 6): a clean cup on a cup counter, the
        // blender's own jug (fixed to the blender like the mixer's bowl), and
        // the two hand tools (water gun / bellows) resting on a counter.
        public bool startsWithCup;
        public bool startsWithBlenderJug;
        public bool startsWithWaterGun;
        public bool startsWithBellows;
    }

    /// <summary>
    /// Star thresholds for one specific human player count (1..4). Per the
    /// development reference (B 9.2, H 9.1), star scores are per-level /
    /// per-player-count data in the original game - never a linear scaling of
    /// the solo values. An entry exists only where captured evidence documents
    /// that exact stage/count combination; a missing count is "no entry"
    /// (absent from the array), never a fabricated number.
    /// </summary>
    [Serializable]
    public sealed class PlayerCountStarThresholds
    {
        public int playerCount;
        public int star1Threshold;
        public int star2Threshold;
        public int star3Threshold;
        public int star4Threshold;
    }

    /// <summary>
    /// When the round clock starts (development reference D 3.3, the public
    /// "prep_levels" list). AlwaysRunning: the clock runs from the start of
    /// play. HoldUntilFirstServe: on prep courses the round clock stays at
    /// the full duration until the first accepted delivery - order ticket
    /// timers, cooking progress and gimmick steps are NOT held with it.
    /// </summary>
    public enum TimerStartPolicy
    {
        AlwaysRunning = 0,
        HoldUntilFirstServe = 1
    }

    [Serializable]
    public sealed class KitchenCourseSpec
    {
        public string stageId;
        public string courseId;
        public string titleKo;
        public KitchenTheme theme;
        public float roundDurationSeconds;
        public float halfX;
        public float halfZ;
        public float gridStep;
        public int star1Threshold;
        public int star2Threshold;
        public int star3Threshold;
        public int star4Threshold;
        /// <summary>
        /// Evidenced per-player-count star thresholds. Counts without an entry
        /// fall back to the legacy single star1..4Threshold values above
        /// (see GetStarThresholds).
        /// </summary>
        public PlayerCountStarThresholds[] starThresholdsByPlayerCount;
        /// <summary>Round-clock start policy; defaults to AlwaysRunning.</summary>
        public TimerStartPolicy timerStartPolicy;
        public bool autoCleanReturnedPlates;
        public bool usesWatersideLanterns;
        public bool usesMovingGondola;
        public Vector3 chef1Spawn;
        public Vector3 chef2Spawn;
        public FloorBeltSpec[] floorBelts;
        public CityShuttleSpec cityShuttle;
        public World3CastleSpec world3Castle;
        public Vector3[] planterPositions;
        public CourseRecipeSpec[] recipes;
        public CourseStationSpec[] stations;

        /// <summary>
        /// Resolves the star thresholds for a human player count. Counts with an
        /// evidenced entry use it verbatim; every other count falls back to the
        /// legacy single thresholds (star1..4Threshold) - values are never
        /// scaled or interpolated (reference B 9.2).
        /// </summary>
        public (int star1, int star2, int star3, int star4) GetStarThresholds(int playerCount)
        {
            if (starThresholdsByPlayerCount != null)
            {
                for (int i = 0; i < starThresholdsByPlayerCount.Length; i++)
                {
                    var e = starThresholdsByPlayerCount[i];
                    if (e != null && e.playerCount == playerCount)
                        return (e.star1Threshold, e.star2Threshold, e.star3Threshold, e.star4Threshold);
                }
            }
            return (star1Threshold, star2Threshold, star3Threshold, star4Threshold);
        }

        /// <summary>
        /// Prep-phase hold decision (reference D 3.3): true while a
        /// HoldUntilFirstServe course has not yet seen its first accepted
        /// delivery. Only the round clock is held; everything else ticks.
        /// </summary>
        public bool ShouldHoldRoundTimer(bool firstServeDone)
            => timerStartPolicy == TimerStartPolicy.HoldUntilFirstServe && !firstServeDone;

        public bool HasPlayerCountStarThresholds(int playerCount)
        {
            if (starThresholdsByPlayerCount == null) return false;
            for (int i = 0; i < starThresholdsByPlayerCount.Length; i++)
            {
                var e = starThresholdsByPlayerCount[i];
                if (e != null && e.playerCount == playerCount) return true;
            }
            return false;
        }
    }

    /// <summary>
    /// Authoritative course definitions for World 1 (Tutorial + Story 1-1..1-6),
    /// plus automatic world-map stage resolution and pure belt/gondola geometry evaluators.
    /// Coordinate frame: +X East (Screen Right), +Z North (Screen Up).
    /// </summary>
    public static class Oc2CourseData
    {
        private static readonly Dictionary<string, string> IngredientLabelsKoSource = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { "lettuce", "양상추" },
            { "tomato", "토마토" },
            { "cucumber", "오이" },
            { "fish", "생선" },
            { "shrimp", "새우" },
            { "rice", "쌀" },
            { "cooked_rice", "익힌 밥" },
            { "nori", "김" },
            { "beef", "소고기" },
            { "pasta", "파스타면" },
            { "chicken", "닭고기" },
            { "potato", "감자" },
            { "mushroom", "버섯" },
            { "tortilla", "토르티야" },
            { "burger_bun", "버거 번" },
            { "cheese", "치즈" },
            { "dough", "피자 도우" },
            { "flour", "밀가루" },
            { "egg", "달걀" },
            { "chocolate", "초콜릿" },
            { "carrot", "당근" },
            { "pepperoni", "페퍼로니" },
            { "honey", "꿀" },
            { "strawberry", "딸기" },
            { "banana", "바나나" },
            { "pineapple", "파인애플" },
            { "watermelon", "수박" },
            { "milk", "우유" },
            { "whipped_cream", "휘핑크림" },
            { "marshmallow", "마시멜로" },
            { "dried_fruit", "건과일" },
            { "orange", "오렌지" },
            { "hot_chocolate", "핫초콜릿" },
            { "xmas_cookie", "크리스마스 쿠키" },
            { "xmas_pudding", "크리스마스 푸딩" }
        };

        private static Dictionary<string, string> _ingredientLabelsCache;
        private static int _ingredientLabelsVersion = -1;

        /// <summary>Ingredient display labels in the current language (keys are ingredient ids).</summary>
        public static Dictionary<string, string> IngredientLabelsKo
        {
            get
            {
                if (_ingredientLabelsCache == null || _ingredientLabelsVersion != Oc2Loc.Version)
                {
                    var table = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                    foreach (var kv in IngredientLabelsKoSource) table[kv.Key] = Oc2Loc.T(kv.Value);
                    _ingredientLabelsCache = table;
                    _ingredientLabelsVersion = Oc2Loc.Version;
                }
                return _ingredientLabelsCache;
            }
        }

        /// <summary>
        /// Stages closed as "개발 중" (under development). World-map entry is
        /// refused for these ids in single-player and online play alike, while
        /// the course data itself keeps loading normally (tests, benchmarks
        /// and future content are unaffected). Worlds 7/8 (story-7-1..7-6,
        /// story-8-1..8-6) are renumbered copies of worlds 5/6, so they stay
        /// closed until real maps replace them. This list is the single
        /// source of truth for the closure: empty it to reopen everything.
        /// </summary>
        public static readonly string[] UnderDevelopmentStageIds =
        {
            "story-7-1", "story-7-2", "story-7-3", "story-7-4", "story-7-5", "story-7-6",
            "story-8-1", "story-8-2", "story-8-3", "story-8-4", "story-8-5", "story-8-6"
        };

        private static readonly HashSet<string> UnderDevelopmentStageIdSet =
            new HashSet<string>(UnderDevelopmentStageIds, StringComparer.OrdinalIgnoreCase);

        public static bool IsStageUnderDevelopment(string stageId)
        {
            return !string.IsNullOrEmpty(stageId) && UnderDevelopmentStageIdSet.Contains(stageId);
        }

        public static string NormalizeCourseKey(string stageOrCourseId)
        {
            if (string.IsNullOrEmpty(stageOrCourseId)) return "tutorial";
            string s = stageOrCourseId.Trim().ToLowerInvariant();
            string reviewedKey = ReviewedWorldCourses.Normalize(s);
            if (reviewedKey != null) return reviewedKey;
            if (s.Contains("tutorial") || s == "tut") return "tutorial";
            string kevinKey = KevinCourses.NormalizeKey(s);
            if (kevinKey != null) return kevinKey;
            string beachKey = BeachCourses.NormalizeKey(s);
            if (beachKey != null) return beachKey;
            string winterKey = WinterCourses.NormalizeKey(s);
            if (winterKey != null) return winterKey;
            if (s == "story-1-1" || s == "course_story_1_1_sashimi" || s == "1-1") return "story-1-1";
            if (s == "story-1-2" || s == "course_story_1_2_sushi" || s == "1-2") return "story-1-2";
            if (s == "story-1-3" || s == "course_story_1_3_sushi_wash" || s == "1-3") return "story-1-3";
            if (s == "story-1-4" || s == "course_story_1_4_sushi_conveyors" || s == "1-4") return "story-1-4";
            if (s == "story-1-5" || s == "course_story_1_5_pasta" || s == "1-5") return "story-1-5";
            if (s == "story-1-6" || s == "oc2_standalone_story_1_6" || s == "1-6") return "story-1-6";

            if (s == "story-2-1" || s == "course_story_2_1_river_fry" || s == "2-1") return "story-2-1";
            if (s == "story-2-2" || s == "course_story_2_2_sky_pasta" || s == "2-2") return "story-2-2";
            if (s == "story-2-3" || s == "course_story_2_3_shuttle_pasta" || s == "2-3") return "story-2-3";
            if (s == "story-2-4" || s == "course_story_2_4_mine_burrito" || s == "2-4") return "story-2-4";
            if (s == "story-2-5" || s == "course_story_2_5_mine_rail_burrito" || s == "2-5") return "story-2-5";
            if (s == "story-2-6" || s == "course_story_2_6_mine_burger" || s == "2-6") return "story-2-6";

            string swampKey = SwampWorldCourses.NormalizeKey(s);
            if (swampKey != null) return swampKey;

            string world3Key = s switch
            {
                "3-1" or "story-3-1" or "world3_castle_dining" => "story-3-1",
                "3-2" or "story-3-2" or "world3_castle_islands" => "story-3-2",
                "3-3" or "story-3-3" or "world3_castle_slide" => "story-3-3",
                "3-4" or "story-3-4" or "world3_castle_hatch" => "story-3-4",
                "3-5" or "story-3-5" or "course_story_3_5_tide_rafts" => "story-3-5",
                "3-6" or "story-3-6" or "course_story_3_6_breakaway_ship" => "story-3-6",
                _ => null
            };
            if (world3Key != null) return world3Key;

            string world5Key = s switch
            {
                "5-1" or "story-5-1" or World5DeckCourses.PondCourseId => "story-5-1",
                "5-2" or "story-5-2" or World5DeckCourses.BalloonCourseId => "story-5-2",
                "5-3" or "story-5-3" or World5DeckCourses.MineCourseId => "story-5-3",
                "5-4" or "story-5-4" or World5SchoolCourses.SchoolId => "story-5-4",
                "5-5" or "story-5-5" or World5SchoolCourses.MirrorsId => "story-5-5",
                "5-6" or "story-5-6" or World5PhaseRig.CourseId => "story-5-6",
                _ => null
            };
            if (world5Key != null) return world5Key;

            string world6Key = s switch
            {
                "6-1" or "story-6-1" or "world6-1" => "story-6-1",
                "6-2" or "story-6-2" or "world6-2" => "story-6-2",
                "6-3" or "story-6-3" or "world6-3" => "story-6-3",
                "6-4" or "story-6-4" or "world6-4" => "story-6-4",
                "6-5" or "story-6-5" or "world6-5" => "story-6-5",
                "6-6" or "story-6-6" or "world6-6" => "story-6-6",
                _ => null
            };
            if (world6Key != null) return world6Key;


            string cityKey = CityMarketCourses.NormalizeKey(s);
            if (cityKey != null) return $"city-market-{cityKey.Substring(6)}";
            if (s.Length == "city-market-3-1".Length && s.StartsWith("city-market-3-") && s[^1] >= '1' && s[^1] <= '6')
                return s;

            if (s.StartsWith("story-4-2"))
                return "story-1-2";
            if (s.StartsWith("story-4-1") || s.StartsWith("story-4-5"))
                return "story-1-3";
            if (s.StartsWith("story-4-3"))
                return "story-1-4";
            if (s.StartsWith("story-2-"))
                return "story-2-1";
            if (s.StartsWith("story-1-") || s.StartsWith("story-3-"))
                return "story-1-1";
            if (s.StartsWith("story-6-") || s.StartsWith("kevin") || s.StartsWith("k"))
                return "story-1-6";
            return "tutorial";
        }

        public static KitchenCourseSpec GetCourse(string stageOrCourseId, string displayLabelOverride = null)
        {
            var spec = GetReferenceCourse(stageOrCourseId, displayLabelOverride);
            string key = NormalizeCourseKey(stageOrCourseId);
            // Star thresholds come from this game's own scoring, for 1 and 2
            // players (Oc2StarTargets). The builders keep the captured
            // reference sets only as the model's input for "has a 4th star".
            // The closed worlds 7/8 keep their reference sets.
            if (!ReviewedWorldCourses.IsStage(key)) Oc2StarTargets.ApplyTo(spec, key);
            return spec;
        }

        /// <summary>
        /// The course exactly as its builder defines it, with the captured
        /// reference star sets instead of the derived ones. Used by tests that
        /// check the captured data; gameplay always goes through GetCourse.
        /// </summary>
        public static KitchenCourseSpec GetReferenceCourse(string stageOrCourseId, string displayLabelOverride = null)
        {
            string key = NormalizeCourseKey(stageOrCourseId);
            if (ReviewedWorldCourses.IsStage(key)) return ReviewedWorldCourses.Build(key);
            KitchenCourseSpec spec = key switch
            {
                "story-1-1" => BuildStory11(),
                "story-1-2" => BuildStory12(),
                "story-1-3" => BuildStory13(),
                "story-1-4" => BuildStory14(),
                "story-1-5" => BuildStory15(),
                "story-1-6" => BuildStory16(),
                "story-2-1" => BuildStory21(),
                "story-2-2" => BuildStory22(),
                "story-2-3" => BuildStory23(),
                "story-2-4" => BuildStory24(),
                "story-2-5" => BuildStory25(),
                "story-2-6" => BuildStory26(),
                "story-4-1" or "story-4-2" or "story-4-3" or "story-4-4" or "story-4-5" or "story-4-6"
                    => SwampWorldCourses.Build(key),
                "story-3-1" or "story-3-2" or "story-3-3" or "story-3-4" => World3CastleCourses.Build(key),
                "story-3-5" or "story-3-6" => World3WaterCourses.Build(key),
                "story-5-1" or "story-5-2" or "story-5-3" => World5DeckCourses.Build(key),
                "story-5-4" or "story-5-5" => World5SchoolCourses.Build(key),
                "story-5-6" => World5PhaseRig.CreateCourse(),
                "story-6-1" => World6Air.Build(1),
                "story-6-2" => World6Alien.Build(2),
                "story-6-3" => World6Alien.Build(3),
                "story-6-4" => World6Air.Build(4),
                "story-6-5" => World6Alien.Build(5),
                "story-6-6" => World6Finale.Build(),
                _ when key.StartsWith("kevin-", StringComparison.Ordinal) => KevinCourses.Build(key),
                _ when key.StartsWith("beach-", StringComparison.Ordinal) => BeachCourses.Build(key),
                _ when key.StartsWith("xmas-", StringComparison.Ordinal) => WinterCourses.Build(key),
                _ when key.StartsWith("city-market-", StringComparison.Ordinal)
                    => CityMarketCourses.Build($"story-{key.Substring(12)}"),
                _ => BuildTutorial()
            };
            if (!string.IsNullOrEmpty(stageOrCourseId))
            {
                spec.stageId = spec.theme == KitchenTheme.Kevin || spec.theme == KitchenTheme.Beach || key.StartsWith("city-market-", StringComparison.Ordinal)
                    ? key : stageOrCourseId;
            }
            if (!string.IsNullOrEmpty(displayLabelOverride) &&
                spec.theme is not (KitchenTheme.World3Castle or KitchenTheme.World3Water or KitchenTheme.World5 or KitchenTheme.World6 or KitchenTheme.Kevin or KitchenTheme.Beach))
            {
                spec.titleKo = spec.theme == KitchenTheme.CityMarket || SwampWorldCourses.IsWorld4Theme(spec.theme)
                    ? $"{displayLabelOverride} · {spec.titleKo}"
                    : displayLabelOverride;
            }
            return spec;
        }

        public static Vector2 EvaluateBeltVelocityAt(KitchenCourseSpec spec, float x, float z)
        {
            if (spec?.floorBelts == null) return Vector2.zero;
            for (int i = 0; i < spec.floorBelts.Length; i++)
            {
                var b = spec.floorBelts[i];
                if (Mathf.Abs(x - b.center.x) <= b.halfSize.x && Mathf.Abs(z - b.center.z) <= b.halfSize.y)
                {
                    return b.velocity;
                }
            }
            return Vector2.zero;
        }

        /// <summary>
        /// Story 1-5 Gondola deck walkability: crossing between MainDeck (x <= 1.05)
        /// and ServingDeck (x >= 1.15) requires Z overlap with the moving serving deck.
        /// </summary>
        public static bool IsStory15GondolaWalkable(float x, float z, float servingDeckZ)
        {
            const float mainMinX = -3.76f;
            const float mainMaxX = 1.05f;
            const float mainMaxAbsZ = 3.22f;
            const float servingMinX = 1.15f;
            const float servingMaxX = 3.68f;
            const float servingHalfZ = 1.42f;
            const float seamHalfZ = 1.38f;

            if (x >= mainMinX && x <= mainMaxX && Mathf.Abs(z) <= mainMaxAbsZ) return true;
            if (x >= servingMinX && x <= servingMaxX && Mathf.Abs(z - servingDeckZ) <= servingHalfZ) return true;
            if (x > mainMaxX && x < servingMinX)
            {
                return Mathf.Abs(z) <= mainMaxAbsZ && Mathf.Abs(z - servingDeckZ) <= seamHalfZ;
            }
            return false;
        }

        public static bool IsStory21RaftWalkable(float x, float z, float prepRaftX, float prepRaftZ)
        {
            bool onPrep = Mathf.Abs(x - prepRaftX) <= 2.65f && Mathf.Abs(z - prepRaftZ) <= 0.90f;
            bool onCook = Mathf.Abs(x) <= 2.98f && Mathf.Abs(z - (-1.55f)) <= 1.25f;
            return onPrep || onCook;
        }

        public static bool IsStory24MineWalkable(float x, float z)
        {
            bool onLeft = x >= -4.55f && x <= -1.05f && Mathf.Abs(z) <= 3.15f;
            bool onRight = x >= 1.05f && x <= 4.55f && Mathf.Abs(z) <= 3.15f;
            bool onBridge = Mathf.Abs(x) <= 1.15f && z >= -3.15f && z <= -2.42f;
            return onLeft || onRight || onBridge;
        }

        public static Vector2 RotateStory26PointXZ(float x, float z, float yawDeg)
        {
            float rad = yawDeg * Mathf.Deg2Rad;
            float cos = Mathf.Cos(rad);
            float sin = Mathf.Sin(rad);
            // Matches Unity Quaternion.Euler(0, yawDeg, 0) * (x, 0, z)
            return new Vector2(x * cos + z * sin, -x * sin + z * cos);
        }

        private static CourseStationSpec St(string id, string label, StationKind kind, float x, float z, float yaw,
            string crateIng = null, bool plate = false, bool pot = false, bool ext = false, bool pan = false, bool fryer = false,
            bool mixerBowl = false, bool steamerBasket = false) =>
            new CourseStationSpec
            {
                stationId = id,
                labelKo = label,
                kind = kind,
                position = new Vector3(x, 0f, z),
                yawDeg = yaw,
                crateIngredient = crateIng,
                startsWithPlate = plate,
                startsWithPot = pot,
                startsWithPan = pan,
                startsWithFryBasket = fryer,
                startsWithExtinguisher = ext,
                startsWithMixingBowl = mixerBowl,
                startsWithSteamerBasket = steamerBasket
            };

        private static CourseRecipeSpec Recipe(string id, string title, string[] tokens, string[] icons, int pts, float dur) =>
            new CourseRecipeSpec
            {
                recipeId = id,
                titleKo = title,
                requiredTokens = tokens,
                iconIds = icons,
                basePoints = pts,
                orderDuration = dur
            };

        private static KitchenCourseSpec BuildTutorial()
        {
            const float step = 0.85f;
            float nz = 3.2f, sz = -3.2f, ex = 4.9f, wx = -4.9f;
            return new KitchenCourseSpec
            {
                stageId = "tutorial",
                courseId = "course_tutorial_onion_castle",
                titleKo = Oc2Loc.T("튜토리얼 · 양파 왕의 성 주방"),
                theme = KitchenTheme.Castle,
                roundDurationSeconds = 90f,
                halfX = 5.5f,
                halfZ = 3.85f,
                gridStep = step,
                star1Threshold = 120,
                star2Threshold = 260,
                star3Threshold = 420,
                autoCleanReturnedPlates = false,
                chef1Spawn = new Vector3(-1.3f, 0f, -1.2f),
                chef2Spawn = new Vector3(1.3f, 0f, -1.2f),
                recipes = new[]
                {
                    Recipe("salad_lettuce", Oc2Loc.T("양상추 샐러드"), new[] { "lettuce:chopped" }, new[] { "lettuce" }, 60, 58f),
                    Recipe("salad_tomato", Oc2Loc.T("토마토 샐러드"), new[] { "lettuce:chopped", "tomato:chopped" }, new[] { "lettuce", "tomato" }, 90, 68f),
                    // Final QA step 2: the tutorial's guided sequence ends on the
                    // lettuce+tomato+cucumber salad shown in the reference serve
                    // guidance; the guide rig unlocks it after the first serve.
                    Recipe("salad_trio", Oc2Loc.T("양상추·토마토·오이 샐러드"), new[] { "lettuce:chopped", "tomato:chopped", "cucumber:chopped" }, new[] { "lettuce", "tomato", "cucumber" }, 125, 76f)
                },
                stations = new[]
                {
                    St("tut_crate_lettuce", Oc2Loc.T("양상추 상자"), StationKind.Crate, -2.55f, nz, 180f, crateIng: "lettuce"),
                    St("tut_crate_tomato", Oc2Loc.T("토마토 상자"), StationKind.Crate, -1.70f, nz, 180f, crateIng: "tomato"),
                    St("tut_crate_cucumber", Oc2Loc.T("오이 상자"), StationKind.Crate, ex, 0.0f, -90f, crateIng: "cucumber"),
                    St("tut_prep_n1", Oc2Loc.T("손질 작업대 1"), StationKind.Counter, -0.85f, nz, 180f),
                    St("tut_prep_n2", Oc2Loc.T("손질 작업대 2"), StationKind.Counter, 0.00f, nz, 180f),
                    St("tut_board_1", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, 0.85f, nz, 180f),
                    St("tut_board_2", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, 1.70f, nz, 180f),
                    St("tut_prep_n3", Oc2Loc.T("소화기 작업대"), StationKind.Counter, 2.55f, nz, 180f, ext: true),
                    St("tut_island_1", Oc2Loc.T("중앙 조리대 1"), StationKind.Counter, -0.85f, 0.0f, 0f),
                    St("tut_island_2", Oc2Loc.T("중앙 조리대 2"), StationKind.Counter, 0.00f, 0.0f, 0f),
                    St("tut_island_3", Oc2Loc.T("중앙 조리대 3"), StationKind.Counter, 0.85f, 0.0f, 0f),
                    St("tut_plate_1", Oc2Loc.T("접시대 1"), StationKind.Counter, -1.70f, sz, 0f, plate: true),
                    St("tut_plate_2", Oc2Loc.T("접시대 2"), StationKind.Counter, -0.85f, sz, 0f, plate: true),
                    St("tut_plate_3", Oc2Loc.T("접시대 3"), StationKind.Counter, 0.00f, sz, 0f, plate: true),
                    St("tut_serving", Oc2Loc.T("배식대"), StationKind.ServingPass, 0.85f, sz, 0f),
                    St("tut_plate_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 1.70f, sz, 0f),
                    St("tut_sink", Oc2Loc.T("싱크대"), StationKind.Sink, ex, -0.85f, -90f),
                    St("tut_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, ex, 0.85f, -90f),
                    St("tut_west_1", Oc2Loc.T("보조 작업대 1"), StationKind.Counter, wx, -0.45f, 90f),
                    St("tut_west_2", Oc2Loc.T("보조 작업대 2"), StationKind.Counter, wx, 0.45f, 90f)
                }
            };
        }

        private static KitchenCourseSpec BuildStory11()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-1-1",
                courseId = "course_story_1_1_sashimi",
                titleKo = Oc2Loc.T("스토리 1-1 · 사시미 비스트로"),
                theme = KitchenTheme.Bistro,
                roundDurationSeconds = 150f,
                halfX = 4.5f,
                halfZ = 3.65f,
                gridStep = 0.80f,
                // Captured 1-player star set (final QA step 0-B); the legacy
                // fields mirror it as the fallback for other player counts.
                star1Threshold = 20,
                star2Threshold = 60,
                star3Threshold = 240,
                star4Threshold = 1300,
                starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 20, star2Threshold = 60, star3Threshold = 240, star4Threshold = 1300 }
                },
                timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe,
                autoCleanReturnedPlates = true,
                chef1Spawn = new Vector3(-1.35f, 0f, 1.25f),
                chef2Spawn = new Vector3(1.35f, 0f, 1.25f),
                // Final QA step 2: 1-1 is a sashimi-only bistro. The rice pots,
                // rice/nori crates and the two sushi recipes that used to be
                // here are outside the stage's reference scope and are removed;
                // sushi starts at 1-2.
                recipes = new[]
                {
                    Recipe("sashimi_fish", Oc2Loc.T("생선 사시미"), new[] { "fish:chopped" }, new[] { "fish" }, 65, 58f),
                    Recipe("sashimi_shrimp", Oc2Loc.T("새우 사시미"), new[] { "shrimp:chopped" }, new[] { "shrimp" }, 65, 58f)
                },
                stations = new[]
                {
                    St("s11_island_l1", Oc2Loc.T("좌측 섬 접시 1"), StationKind.Counter, -1.70f, 0.20f, 0f, plate: true),
                    St("s11_island_l2", Oc2Loc.T("좌측 섬 접시 2"), StationKind.Counter, -0.90f, 0.20f, 0f, plate: true),
                    St("s11_island_r1", Oc2Loc.T("우측 섬 접시 1"), StationKind.Counter, 0.90f, 0.20f, 0f, plate: true),
                    St("s11_island_r2", Oc2Loc.T("우측 섬 접시 2"), StationKind.Counter, 1.70f, 0.20f, 0f, plate: true),
                    St("s11_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, -3.65f, 1.60f, 90f),
                    St("s11_counter_w1", Oc2Loc.T("소화기 거치대"), StationKind.Counter, -3.65f, 0.80f, 90f, ext: true),
                    St("s11_crate_fish", Oc2Loc.T("생선 상자"), StationKind.Crate, -3.65f, 0.00f, 90f, crateIng: "fish"),
                    St("s11_counter_w2", Oc2Loc.T("서측 조리대"), StationKind.Counter, -3.65f, -0.80f, 90f),
                    St("s11_serving", Oc2Loc.T("배식대"), StationKind.ServingPass, 3.65f, 1.20f, -90f),
                    St("s11_return", Oc2Loc.T("깨끗한 접시 반환대"), StationKind.PlateReturn, 3.65f, 0.40f, -90f),
                    St("s11_crate_shrimp", Oc2Loc.T("새우 상자"), StationKind.Crate, 3.65f, -0.40f, -90f, crateIng: "shrimp"),
                    St("s11_counter_e1", Oc2Loc.T("동측 조리대"), StationKind.Counter, 3.65f, -1.20f, -90f),
                    St("s11_board_l1", Oc2Loc.T("좌측 도마 1"), StationKind.ChoppingBoard, -2.50f, -2.85f, 0f),
                    St("s11_board_l2", Oc2Loc.T("좌측 도마 2"), StationKind.ChoppingBoard, -1.70f, -2.85f, 0f),
                    St("s11_board_r1", Oc2Loc.T("우측 도마 1"), StationKind.ChoppingBoard, 1.70f, -2.85f, 0f),
                    St("s11_board_r2", Oc2Loc.T("우측 도마 2"), StationKind.ChoppingBoard, 2.50f, -2.85f, 0f)
                }
            };
        }

        private static KitchenCourseSpec BuildStory12()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-1-2",
                courseId = "course_story_1_2_sushi",
                titleKo = Oc2Loc.T("스토리 1-2 · 물가의 초밥 주방"),
                theme = KitchenTheme.WatersidePier,
                roundDurationSeconds = 150f,
                halfX = 3.9f,
                halfZ = 3.5f,
                gridStep = 0.68f,
                // Captured 1-player star set (final QA step 0-B); the legacy
                // fields mirror it as the fallback for other player counts.
                star1Threshold = 60,
                star2Threshold = 180,
                star3Threshold = 300,
                star4Threshold = 1350,
                starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 60, star2Threshold = 180, star3Threshold = 300, star4Threshold = 1350 }
                },
                timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe,
                autoCleanReturnedPlates = true,
                usesWatersideLanterns = true,
                chef1Spawn = new Vector3(-1.70f, 0f, 1.45f),
                chef2Spawn = new Vector3(2.05f, 0f, -0.10f),
                recipes = new[]
                {
                    Recipe("sushi_fish", Oc2Loc.T("연어 니기리 초밥"), new[] { "rice:cooked", "nori:prepared", "fish:chopped" }, new[] { "cooked_rice", "nori", "fish" }, 115, 76f),
                    Recipe("sashimi_fish", Oc2Loc.T("생선 사시미"), new[] { "fish:chopped" }, new[] { "fish" }, 65, 58f)
                },
                stations = new[]
                {
                    // Center island: Rice -> Fish -> Nori
                    St("s12_crate_rice", Oc2Loc.T("쌀 상자"), StationKind.Crate, -0.68f, 0.0f, 0f, crateIng: "rice"),
                    St("s12_crate_fish", Oc2Loc.T("생선 상자"), StationKind.Crate, 0.00f, 0.0f, 0f, crateIng: "fish"),
                    St("s12_crate_nori", Oc2Loc.T("김 상자"), StationKind.Crate, 0.68f, 0.0f, 0f, crateIng: "nori"),

                    // North row (+2.72f)
                    St("s12_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, -3.06f, 2.72f, 180f, ext: true),
                    St("s12_counter_tl", Oc2Loc.T("상단 좌측 작업대"), StationKind.Counter, -2.38f, 2.72f, 180f),
                    St("s12_board_1", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, -1.70f, 2.72f, 180f),
                    St("s12_board_2", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, -1.02f, 2.72f, 180f),
                    St("s12_board_3", Oc2Loc.T("도마 3"), StationKind.ChoppingBoard, -0.34f, 2.72f, 180f),
                    St("s12_plate_1", Oc2Loc.T("상단 접시 1"), StationKind.Counter, 0.34f, 2.72f, 180f, plate: true),
                    St("s12_plate_2", Oc2Loc.T("상단 접시 2"), StationKind.Counter, 1.02f, 2.72f, 180f, plate: true),
                    St("s12_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 1.70f, 2.72f, 180f),
                    St("s12_serving", Oc2Loc.T("배식대"), StationKind.ServingPass, 2.38f, 2.72f, 180f),
                    St("s12_counter_tr", Oc2Loc.T("상단 우측 작업대"), StationKind.Counter, 3.06f, 2.72f, 180f),

                    // South row (-2.72f)
                    St("s12_counter_bl1", Oc2Loc.T("하단 작업대 1"), StationKind.Counter, -3.06f, -2.72f, 0f),
                    St("s12_counter_bl2", Oc2Loc.T("하단 작업대 2"), StationKind.Counter, -2.38f, -2.72f, 0f),
                    St("s12_counter_bl3", Oc2Loc.T("하단 작업대 3"), StationKind.Counter, -1.70f, -2.72f, 0f),
                    St("s12_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, -1.02f, -2.72f, 0f),
                    St("s12_plate_3", Oc2Loc.T("하단 접시 3"), StationKind.Counter, -0.34f, -2.72f, 0f, plate: true),
                    St("s12_hob_1", Oc2Loc.T("밥 냄비 1"), StationKind.StovePot, 0.34f, -2.72f, 0f, pot: true),
                    St("s12_hob_2", Oc2Loc.T("밥 냄비 2"), StationKind.StovePot, 1.02f, -2.72f, 0f, pot: true),
                    St("s12_hob_3", Oc2Loc.T("밥 냄비 3"), StationKind.StovePot, 1.70f, -2.72f, 0f, pot: true),
                    St("s12_plate_4", Oc2Loc.T("하단 접시 4"), StationKind.Counter, 2.38f, -2.72f, 0f, plate: true),
                    St("s12_counter_br", Oc2Loc.T("하단 우측 작업대"), StationKind.Counter, 3.06f, -2.72f, 0f)
                }
            };
        }

        private static KitchenCourseSpec BuildStory13()
        {
            var sts = new List<CourseStationSpec>
            {
                // North row (+2.52f)
                St("s13_corner_nw", Oc2Loc.T("작업대"), StationKind.Counter, -3.78f, 2.52f, 180f),
                St("s13_board_1", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, -3.15f, 2.52f, 180f),
                St("s13_north_1", Oc2Loc.T("작업대"), StationKind.Counter, -2.52f, 2.52f, 180f),
                St("s13_board_2", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, -1.89f, 2.52f, 180f),
                St("s13_north_2", Oc2Loc.T("작업대"), StationKind.Counter, -1.26f, 2.52f, 180f),
                St("s13_board_3", Oc2Loc.T("도마 3"), StationKind.ChoppingBoard, -0.63f, 2.52f, 180f),
                St("s13_div_n", Oc2Loc.T("작업대"), StationKind.Counter, 0f, 2.52f, 180f),
                St("s13_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 0.63f, 2.52f, 180f, ext: true),
                St("s13_hob_1", Oc2Loc.T("밥 냄비 1"), StationKind.StovePot, 1.26f, 2.52f, 180f, pot: true),
                St("s13_hob_2", Oc2Loc.T("밥 냄비 2"), StationKind.StovePot, 1.89f, 2.52f, 180f, pot: true),
                St("s13_hob_3", Oc2Loc.T("밥 냄비 3"), StationKind.StovePot, 2.52f, 2.52f, 180f, pot: true),
                St("s13_corner_ne", Oc2Loc.T("작업대"), StationKind.Counter, 3.15f, 2.52f, 180f),

                // West wall (-3.78f)
                St("s13_left_u", Oc2Loc.T("작업대"), StationKind.Counter, -3.78f, 1.89f, 90f),
                St("s13_crate_rice", Oc2Loc.T("쌀 상자"), StationKind.Crate, -3.78f, 1.26f, 90f, crateIng: "rice"),
                St("s13_crate_shrimp", Oc2Loc.T("새우 상자"), StationKind.Crate, -3.78f, 0.63f, 90f, crateIng: "shrimp"),
                St("s13_crate_nori", Oc2Loc.T("김 상자"), StationKind.Crate, -3.78f, 0.00f, 90f, crateIng: "nori"),
                St("s13_serving", Oc2Loc.T("배식대"), StationKind.ServingPass, -3.78f, -0.945f, 90f),

                // Left plating island (-1.89f)
                St("s13_island_p1", Oc2Loc.T("접시 1"), StationKind.Counter, -1.89f, 0.63f, 0f, plate: true),
                St("s13_island_m", Oc2Loc.T("작업대"), StationKind.Counter, -1.89f, 0.00f, 0f),
                St("s13_island_p2", Oc2Loc.T("접시 2"), StationKind.Counter, -1.89f, -0.63f, 0f, plate: true),

                // Right wall (+3.15f)
                St("s13_right_u", Oc2Loc.T("작업대"), StationKind.Counter, 3.15f, 1.89f, -90f),
                St("s13_right_p3", Oc2Loc.T("접시 3"), StationKind.Counter, 3.15f, 1.26f, -90f, plate: true),
                St("s13_crate_cucumber", Oc2Loc.T("오이 상자"), StationKind.Crate, 3.15f, 0.63f, -90f, crateIng: "cucumber"),
                St("s13_right_m", Oc2Loc.T("작업대"), StationKind.Counter, 3.15f, 0.00f, -90f),
                St("s13_right_p4", Oc2Loc.T("접시 4"), StationKind.Counter, 3.15f, -0.63f, -90f, plate: true),
                St("s13_right_e", Oc2Loc.T("작업대"), StationKind.Counter, 3.15f, -1.26f, -90f),

                // Detached south-east sink bank (-1.89f)
                St("s13_sink_drainer", Oc2Loc.T("배수 작업대"), StationKind.Counter, 1.26f, -1.89f, 0f),
                St("s13_sink", Oc2Loc.T("싱크대"), StationKind.Sink, 1.89f, -1.89f, 0f),
                St("s13_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 2.52f, -1.89f, 0f)
            };

            float[] divZs = { 1.89f, 1.26f, 0.63f, 0f, -0.63f, -1.26f };
            for (int i = 0; i < divZs.Length; i++)
            {
                sts.Add(St($"s13_div_{i + 1}", Oc2Loc.T("분리 작업대"), StationKind.Counter, 0f, divZs[i], 0f));
            }
            sts.Add(St("s13_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 0f, -1.89f, 0f));

            return new KitchenCourseSpec
            {
                stageId = "story-1-3",
                courseId = "course_story_1_3_sushi_wash",
                titleKo = Oc2Loc.T("스토리 1-3 · 두 구역의 초밥 주방"),
                theme = KitchenTheme.NightSushiMarket,
                roundDurationSeconds = 180f,
                halfX = 4.25f,
                halfZ = 3.55f,
                gridStep = 0.63f,
                // Captured 1-player star set (final QA step 0-B); the legacy
                // fields mirror it as the fallback for other player counts.
                star1Threshold = 40,
                star2Threshold = 120,
                star3Threshold = 160,
                star4Threshold = 890,
                starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 40, star2Threshold = 120, star3Threshold = 160, star4Threshold = 890 }
                },
                autoCleanReturnedPlates = false,
                planterPositions = new[] { new Vector3(-1.89f, 0f, -1.26f), new Vector3(1.26f, 0f, -2.52f) },
                chef1Spawn = new Vector3(-1.00f, 0f, 1.35f),
                chef2Spawn = new Vector3(1.89f, 0f, 1.35f),
                recipes = new[]
                {
                    Recipe("sushi_shrimp", Oc2Loc.T("새우 마키 초밥"), new[] { "rice:cooked", "nori:prepared", "shrimp:chopped" }, new[] { "cooked_rice", "nori", "shrimp" }, 120, 78f),
                    Recipe("sushi_cucumber", Oc2Loc.T("오이 마키 초밥"), new[] { "rice:cooked", "nori:prepared", "cucumber:chopped" }, new[] { "cooked_rice", "nori", "cucumber" }, 115, 76f),
                    Recipe("sashimi_shrimp", Oc2Loc.T("새우 사시미"), new[] { "shrimp:chopped" }, new[] { "shrimp" }, 65, 58f)
                },
                stations = sts.ToArray()
            };
        }

        private static KitchenCourseSpec BuildStory14()
        {
            var sts = new List<CourseStationSpec>();
            float[] ringOffsets = { -0.99f, -0.33f, 0.33f, 0.99f };
            void AddRing(string ringKey, float cx, float plateOffsetX, string p1, string p2, float plateYaw)
            {
                int idx = 0;
                foreach (float oz in ringOffsets)
                {
                    foreach (float ox in ringOffsets)
                    {
                        bool perim = Mathf.Abs(ox) >= 0.98f || Mathf.Abs(oz) >= 0.98f;
                        if (!perim) continue;
                        float x = cx + ox;
                        float z = -oz; // +Z North
                        bool isUpperPlate = Mathf.Abs(ox - plateOffsetX) < 0.05f && Mathf.Abs(oz - (-0.33f)) < 0.05f;
                        bool isLowerPlate = Mathf.Abs(ox - plateOffsetX) < 0.05f && Mathf.Abs(oz - 0.33f) < 0.05f;
                        if (isUpperPlate || isLowerPlate)
                        {
                            sts.Add(St($"s14_ring_{ringKey}_{(isUpperPlate ? p1 : p2)}", Oc2Loc.T("접시 작업대"), StationKind.Counter, x, z, plateYaw, plate: true));
                        }
                        else
                        {
                            idx++;
                            sts.Add(St($"s14_ring_{ringKey}_{idx}", Oc2Loc.T("작업대"), StationKind.Counter, x, z, 0f));
                        }
                    }
                }
            }
            AddRing("l", -1.70f, 0.99f, "plate_1", "plate_2", -90f);
            AddRing("r", 1.70f, -0.99f, "plate_3", "plate_4", 90f);

            // Top-left crates (-4.42f, +Z)
            sts.Add(St("s14_crate_nori", Oc2Loc.T("김 상자"), StationKind.Crate, -4.42f, 3.30f, 90f, crateIng: "nori"));
            sts.Add(St("s14_crate_rice", Oc2Loc.T("쌀 상자"), StationKind.Crate, -4.42f, 2.64f, 90f, crateIng: "rice"));

            // Top-center bank
            sts.Add(St("s14_crate_fish", Oc2Loc.T("생선 상자"), StationKind.Crate, -0.66f, 3.30f, 180f, crateIng: "fish"));
            sts.Add(St("s14_crate_cucumber", Oc2Loc.T("오이 상자"), StationKind.Crate, -0.66f, 2.64f, 180f, crateIng: "cucumber"));
            sts.Add(St("s14_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 0f, 2.64f, 180f, ext: true));
            sts.Add(St("s14_top_right_c", Oc2Loc.T("상단 작업대"), StationKind.Counter, 0.66f, 3.30f, 180f));
            sts.Add(St("s14_board_1", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, 0.66f, 2.64f, 180f));

            // Right wall (+4.42f)
            sts.Add(St("s14_board_2", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, 4.42f, 3.30f, -90f));
            sts.Add(St("s14_hob_1", Oc2Loc.T("밥 냄비 1"), StationKind.StovePot, 4.42f, 0.66f, -90f, pot: true));
            sts.Add(St("s14_hob_2", Oc2Loc.T("밥 냄비 2"), StationKind.StovePot, 4.42f, 0.00f, -90f, pot: true));
            sts.Add(St("s14_hob_3", Oc2Loc.T("밥 냄비 3"), StationKind.StovePot, 4.42f, -2.64f, -90f, pot: true));

            // Left wall cleanup (-4.42f)
            sts.Add(St("s14_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, -4.42f, -0.66f, 90f));
            sts.Add(St("s14_drainer", Oc2Loc.T("배수 작업대"), StationKind.Counter, -4.42f, -1.32f, 90f));
            sts.Add(St("s14_sink", Oc2Loc.T("싱크대"), StationKind.Sink, -4.42f, -1.98f, 90f));

            // South pass (-3.72f)
            sts.Add(St("s14_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, -0.66f, -3.72f, 0f));
            sts.Add(St("s14_serving", Oc2Loc.T("배식대"), StationKind.ServingPass, 0.33f, -3.72f, 0f));

            return new KitchenCourseSpec
            {
                stageId = "story-1-4",
                courseId = "course_story_1_4_sushi_conveyors",
                titleKo = Oc2Loc.T("스토리 1-4 · 컨베이어 초밥 주방"),
                theme = KitchenTheme.ConveyorBistro,
                roundDurationSeconds = 210f,
                halfX = 4.95f,
                halfZ = 4.25f,
                gridStep = 0.64f,
                // Captured 1-player star set (final QA step 0-B); the legacy
                // fields mirror it as the fallback for other player counts.
                star1Threshold = 80,
                star2Threshold = 180,
                star3Threshold = 340,
                star4Threshold = 950,
                starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 80, star2Threshold = 180, star3Threshold = 340, star4Threshold = 950 }
                },
                autoCleanReturnedPlates = false,
                planterPositions = new[] { new Vector3(0f, 0f, 3.30f) },
                floorBelts = new[]
                {
                    new FloorBeltSpec
                    {
                        beltId = "s14_belt_north",
                        center = new Vector3(0f, 0f, 1.65f),
                        halfSize = new Vector2(3.05f, 0.33f),
                        velocity = new Vector2(0.85f, 0f)
                    },
                    new FloorBeltSpec
                    {
                        beltId = "s14_belt_south",
                        center = new Vector3(0f, 0f, -1.65f),
                        halfSize = new Vector2(3.05f, 0.33f),
                        velocity = new Vector2(-0.85f, 0f)
                    }
                },
                chef1Spawn = new Vector3(-2.54f, 0f, 2.64f),
                chef2Spawn = new Vector3(2.54f, 0f, 2.64f),
                recipes = new[]
                {
                    Recipe("sushi_fish", Oc2Loc.T("연어 니기리 초밥"), new[] { "rice:cooked", "nori:prepared", "fish:chopped" }, new[] { "cooked_rice", "nori", "fish" }, 120, 78f),
                    Recipe("sushi_cucumber", Oc2Loc.T("오이 마키 초밥"), new[] { "rice:cooked", "nori:prepared", "cucumber:chopped" }, new[] { "cooked_rice", "nori", "cucumber" }, 115, 76f)
                },
                stations = sts.ToArray()
            };
        }

        private static KitchenCourseSpec BuildStory15()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-1-5",
                courseId = "course_story_1_5_pasta",
                titleKo = Oc2Loc.T("스토리 1-5 · 곤돌라 파스타 주방"),
                theme = KitchenTheme.SkyGondola,
                roundDurationSeconds = 180f,
                halfX = 4.0f,
                halfZ = 3.55f,
                gridStep = 0.60f,
                // Captured 1-player star set (final QA step 0-B); the legacy
                // fields mirror it as the fallback for other player counts.
                star1Threshold = 40,
                star2Threshold = 100,
                star3Threshold = 200,
                star4Threshold = 700,
                starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 40, star2Threshold = 100, star3Threshold = 200, star4Threshold = 700 }
                },
                timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe,
                autoCleanReturnedPlates = false,
                usesMovingGondola = true,
                chef1Spawn = new Vector3(-0.90f, 0f, 1.15f),
                chef2Spawn = new Vector3(2.25f, 0f, 0.00f),
                recipes = new[]
                {
                    Recipe("pasta_plain", Oc2Loc.T("플레인 파스타"), new[] { "pasta:cooked" }, new[] { "pasta" }, 70, 62f),
                    Recipe("pasta_tomato", Oc2Loc.T("토마토 파스타"), new[] { "pasta:cooked", "tomato:cooked" }, new[] { "pasta", "tomato" }, 125, 82f)
                },
                stations = new[]
                {
                    // MainDeck Fixed North & South stove islands (Pot + mid counter + Pan)
                    St("s15_hob_n_pot", Oc2Loc.T("상단 냄비 화구 (파스타 삶기)"), StationKind.StovePot, -0.80f, 2.84f, 180f, pot: true),
                    St("s15_counter_n_mid", Oc2Loc.T("상단 소화기 거치대"), StationKind.Counter, -0.22f, 2.84f, 180f, ext: true),
                    St("s15_hob_n_pan", Oc2Loc.T("상단 팬 화구 (소스 볶기)"), StationKind.StovePan, 0.36f, 2.84f, 180f, pan: true),

                    St("s15_hob_s_pot", Oc2Loc.T("하단 냄비 화구 (파스타 삶기)"), StationKind.StovePot, -0.80f, -2.84f, 0f, pot: true),
                    St("s15_counter_s_mid", Oc2Loc.T("하단 중간 작업대"), StationKind.Counter, -0.22f, -2.84f, 0f),
                    St("s15_hob_s_pan", Oc2Loc.T("하단 팬 화구 (소스 볶기)"), StationKind.StovePan, 0.36f, -2.84f, 0f, pan: true),

                    // Center counters on MainDeck
                    St("s15_center_1", Oc2Loc.T("중앙 작업대 1"), StationKind.Counter, -0.56f, 0f, 0f),
                    St("s15_center_2", Oc2Loc.T("중앙 작업대 2"), StationKind.Counter, 0.00f, 0f, 0f),
                    St("s15_center_3", Oc2Loc.T("중앙 작업대 3"), StationKind.Counter, 0.54f, 0f, 0f),

                    // PrepBench Moving Strip (x in [-3.45..-1.83], parented to S15_PrepBench)
                    St("s15_prep_trash", Oc2Loc.T("이동 쓰레기통"), StationKind.TrashBin, -3.45f, 0f, 0f),
                    St("s15_prep_board_1", Oc2Loc.T("이동 도마 1"), StationKind.ChoppingBoard, -2.91f, 0f, 0f),
                    St("s15_prep_board_2", Oc2Loc.T("이동 도마 2"), StationKind.ChoppingBoard, -2.37f, 0f, 0f),
                    St("s15_prep_board_3", Oc2Loc.T("이동 도마 3"), StationKind.ChoppingBoard, -1.83f, 0f, 0f),

                    // ServingDeck Moving Gondola (parented to S15_ServingDeck)
                    St("s15_srv_plate_b", Oc2Loc.T("접시대 2"), StationKind.Counter, 1.54f, 1.24f, 180f, plate: true),
                    St("s15_srv_sink", Oc2Loc.T("싱크대"), StationKind.Sink, 2.16f, 1.24f, 180f),
                    St("s15_srv_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 2.78f, 1.24f, 180f),
                    St("s15_srv_crate_tomato", Oc2Loc.T("토마토 상자"), StationKind.Crate, 3.50f, 0.62f, -90f, crateIng: "tomato"),
                    St("s15_srv_plate_a", Oc2Loc.T("접시대 1"), StationKind.Counter, 3.50f, 0.00f, -90f, plate: true),
                    St("s15_srv_crate_pasta", Oc2Loc.T("파스타 상자"), StationKind.Crate, 3.50f, -0.62f, -90f, crateIng: "pasta"),
                    St("s15_srv_serving", Oc2Loc.T("하늘 배식대"), StationKind.ServingPass, 2.40f, -1.24f, 0f)
                }
            };
        }

        private static KitchenCourseSpec BuildStory16()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-1-6",
                courseId = "oc2_standalone_story_1_6",
                titleKo = Oc2Loc.T("스토리 1-6 · 열기구 하늘 주방"),
                theme = KitchenTheme.SkyBalloon,
                roundDurationSeconds = 250f,
                halfX = 3.9f,
                halfZ = 3.85f,
                gridStep = 0.84f,
                // Captured 1-player star set (final QA step 0-B); the legacy
                // fields mirror it as the fallback for other player counts.
                star1Threshold = 200,
                star2Threshold = 240,
                star3Threshold = 340,
                star4Threshold = 1050,
                starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 200, star2Threshold = 240, star3Threshold = 340, star4Threshold = 1050 }
                },
                autoCleanReturnedPlates = false,
                chef1Spawn = new Vector3(-0.9f, 0f, 0.9f),
                chef2Spawn = new Vector3(0.9f, 0f, -0.4f),
                recipes = new[]
                {
                    Recipe("salad_lettuce", Oc2Loc.T("양상추 샐러드"), new[] { "lettuce:chopped" }, new[] { "lettuce" }, 60, 54f),
                    Recipe("salad_lettuce_tomato", Oc2Loc.T("양상추·토마토 샐러드"), new[] { "lettuce:chopped", "tomato:chopped" }, new[] { "lettuce", "tomato" }, 90, 65f),
                    Recipe("salad_lettuce_tomato_cucumber", Oc2Loc.T("트리오 가든 샐러드"), new[] { "lettuce:chopped", "tomato:chopped", "cucumber:chopped" }, new[] { "lettuce", "tomato", "cucumber" }, 125, 76f),
                    // Final QA step 2: phase 2 (the sushi restaurant the balloon
                    // crashes into) serves sushi. The Story16BalloonRig narrows
                    // the order menu to salads in phase 1 and to sushi after the
                    // storm transition; tickets already issued stay active.
                    Recipe("sushi_fish", Oc2Loc.T("연어 니기리 초밥"), new[] { "rice:cooked", "nori:prepared", "fish:chopped" }, new[] { "cooked_rice", "nori", "fish" }, 115, 78f),
                    Recipe("sushi_shrimp", Oc2Loc.T("새우 마키 초밥"), new[] { "rice:cooked", "nori:prepared", "shrimp:chopped" }, new[] { "cooked_rice", "nori", "shrimp" }, 115, 78f)
                },
                stations = new[]
                {
                    St("bal_serving", Oc2Loc.T("하늘 배식대"), StationKind.ServingPass, -0.42f, 3.15f, 180f),
                    St("bal_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 0.42f, 3.15f, 180f),
                    St("bal_board_1", Oc2Loc.T("도마 L1"), StationKind.ChoppingBoard, -2.55f, 1.30f, 90f),
                    St("bal_plate_1", Oc2Loc.T("접시대 L2"), StationKind.Counter, -2.55f, 0.45f, 90f, plate: true),
                    St("bal_board_2", Oc2Loc.T("도마 L3"), StationKind.ChoppingBoard, -2.55f, -0.40f, 90f),
                    St("bal_board_3", Oc2Loc.T("도마 L4"), StationKind.ChoppingBoard, -2.55f, -1.25f, 90f),
                    St("bal_crate_lettuce", Oc2Loc.T("양상추 상자"), StationKind.Crate, 2.55f, 1.25f, -90f, crateIng: "lettuce"),
                    St("bal_crate_tomato", Oc2Loc.T("토마토 상자"), StationKind.Crate, 2.55f, 0.40f, -90f, crateIng: "tomato"),
                    St("bal_crate_cucumber", Oc2Loc.T("오이 상자"), StationKind.Crate, 2.55f, -0.45f, -90f, crateIng: "cucumber"),
                    St("bal_counter_e4", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 2.55f, -1.30f, -90f, ext: true),
                    St("bal_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, -1.26f, -2.55f, 0f),
                    St("bal_sink", Oc2Loc.T("싱크대"), StationKind.Sink, -0.42f, -2.55f, 0f),
                    St("bal_plate_2", Oc2Loc.T("접시 2"), StationKind.Counter, 0.42f, -2.55f, 0f, plate: true),
                    St("bal_plate_3", Oc2Loc.T("접시 3"), StationKind.Counter, 1.26f, -2.55f, 0f, plate: true),

                    // Phase 2 sushi restaurant set (bal2_ prefix). The balloon
                    // rig parks these off-stage during phase 1 and swaps them
                    // in at the storm transition; bal_serving / bal_return are
                    // shared by both phases so the plate circulation and the
                    // serving point never move.
                    St("bal2_crate_rice", Oc2Loc.T("쌀 상자"), StationKind.Crate, -2.55f, 1.30f, 90f, crateIng: "rice"),
                    St("bal2_crate_nori", Oc2Loc.T("김 상자"), StationKind.Crate, -2.55f, 0.45f, 90f, crateIng: "nori"),
                    St("bal2_crate_fish", Oc2Loc.T("생선 상자"), StationKind.Crate, -2.55f, -0.40f, 90f, crateIng: "fish"),
                    St("bal2_crate_shrimp", Oc2Loc.T("새우 상자"), StationKind.Crate, -2.55f, -1.25f, 90f, crateIng: "shrimp"),
                    St("bal2_board_1", Oc2Loc.T("도마 R1"), StationKind.ChoppingBoard, 2.55f, 1.25f, -90f),
                    St("bal2_board_2", Oc2Loc.T("도마 R2"), StationKind.ChoppingBoard, 2.55f, 0.40f, -90f),
                    St("bal2_stove_1", Oc2Loc.T("밥 냄비 1"), StationKind.StovePot, 2.55f, -0.45f, -90f, pot: true),
                    St("bal2_stove_2", Oc2Loc.T("밥 냄비 2"), StationKind.StovePot, 2.55f, -1.30f, -90f, pot: true),
                    St("bal2_crate_lettuce", Oc2Loc.T("양상추 상자"), StationKind.Crate, -1.26f, 3.15f, 180f, crateIng: "lettuce"),
                    St("bal2_crate_tomato", Oc2Loc.T("토마토 상자"), StationKind.Crate, 1.26f, 3.15f, 180f, crateIng: "tomato"),
                    St("bal2_crate_cucumber", Oc2Loc.T("오이 상자"), StationKind.Crate, 2.10f, 3.15f, 180f, crateIng: "cucumber"),
                    St("bal2_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, -1.26f, -2.55f, 0f),
                    St("bal2_plate_1", Oc2Loc.T("접시 1"), StationKind.Counter, -0.42f, -2.55f, 0f, plate: true),
                    St("bal2_plate_2", Oc2Loc.T("접시 2"), StationKind.Counter, 0.42f, -2.55f, 0f, plate: true),
                    St("bal2_sink", Oc2Loc.T("싱크대"), StationKind.Sink, 1.26f, -2.55f, 0f)
                }
            };
        }

        private static KitchenCourseSpec BuildStory21()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-2-1",
                courseId = "course_story_2_1_river_fry",
                titleKo = Oc2Loc.T("스토리 2-1 · 강 위의 튀김 뗏목"),
                theme = KitchenTheme.RiverRafts,
                roundDurationSeconds = 140f,
                halfX = 4.5f,
                halfZ = 3.55f,
                gridStep = 0.68f,
                star1Threshold = 120,
                star2Threshold = 160,
                star3Threshold = 220,
                star4Threshold = 520,
                autoCleanReturnedPlates = true,
                chef1Spawn = new Vector3(-0.70f, 0f, 1.95f),
                chef2Spawn = new Vector3(0.00f, 0f, -1.45f),
                recipes = new[]
                {
                    Recipe("fried_potato", Oc2Loc.T("감자튀김"), new[] { "potato:cooked" }, new[] { "potato" }, 65, 58f),
                    Recipe("fried_chicken", Oc2Loc.T("닭튀김"), new[] { "chicken:cooked" }, new[] { "cooked_chicken" }, 65, 58f),
                    Recipe("fried_combo", Oc2Loc.T("치킨 앤 칩스"), new[] { "chicken:cooked", "potato:cooked" }, new[] { "cooked_chicken", "potato" }, 120, 78f)
                },
                stations = new[]
                {
                    // Upper Moving Prep Raft (S21_PrepRaft around z = +2.05)
                    St("s21_prep_c1", Oc2Loc.T("작업대"), StationKind.Counter, -2.45f, 2.75f, 180f),
                    St("s21_prep_c2", Oc2Loc.T("작업대"), StationKind.Counter, -1.75f, 2.75f, 180f),
                    St("s21_board_1", Oc2Loc.T("도마 1 (썰기)"), StationKind.ChoppingBoard, -1.05f, 2.75f, 180f),
                    St("s21_prep_c3", Oc2Loc.T("작업대"), StationKind.Counter, -0.35f, 2.75f, 180f),
                    St("s21_prep_c4", Oc2Loc.T("작업대"), StationKind.Counter, 0.35f, 2.75f, 180f),
                    St("s21_board_2", Oc2Loc.T("도마 2 (썰기)"), StationKind.ChoppingBoard, 1.05f, 2.75f, 180f),
                    St("s21_prep_c5", Oc2Loc.T("작업대"), StationKind.Counter, 1.75f, 2.75f, 180f),
                    St("s21_prep_c6", Oc2Loc.T("작업대"), StationKind.Counter, 2.45f, 2.75f, 180f),
                    St("s21_prep_w1", Oc2Loc.T("좌측 작업대 1"), StationKind.Counter, -2.45f, 2.05f, 90f),
                    St("s21_prep_w2", Oc2Loc.T("좌측 작업대 2"), StationKind.Counter, -2.45f, 1.35f, 90f),
                    St("s21_prep_e1", Oc2Loc.T("우측 작업대 1"), StationKind.Counter, 2.45f, 2.05f, -90f),
                    St("s21_prep_e2", Oc2Loc.T("우측 작업대 2"), StationKind.Counter, 2.45f, 1.35f, -90f),

                    // Lower Fixed Cook Raft (S21_CookRaft around z = -1.55)
                    St("s21_cook_sw", Oc2Loc.T("작업대"), StationKind.Counter, -2.80f, -2.60f, 0f),
                    St("s21_fryer_1", Oc2Loc.T("튀김기 1"), StationKind.Fryer, -2.10f, -2.60f, 0f, fryer: true),
                    St("s21_crate_chicken", Oc2Loc.T("닭고기 상자"), StationKind.Crate, -1.40f, -2.60f, 0f, crateIng: "chicken"),
                    St("s21_serving", Oc2Loc.T("배식대"), StationKind.ServingPass, -0.35f, -2.60f, 0f),
                    St("s21_plate_return", Oc2Loc.T("깨끗한 접시 반환대"), StationKind.PlateReturn, 0.70f, -2.60f, 0f),
                    St("s21_crate_potato", Oc2Loc.T("감자 상자"), StationKind.Crate, 1.40f, -2.60f, 0f, crateIng: "potato"),
                    St("s21_fryer_2", Oc2Loc.T("튀김기 2"), StationKind.Fryer, 2.10f, -2.60f, 0f, fryer: true),
                    St("s21_cook_se", Oc2Loc.T("작업대"), StationKind.Counter, 2.80f, -2.60f, 0f),

                    St("s21_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, -2.80f, -0.50f, 90f, ext: true),
                    St("s21_plate_1", Oc2Loc.T("접시 1"), StationKind.Counter, -2.80f, -1.20f, 90f, plate: true),
                    St("s21_plate_2", Oc2Loc.T("접시 2"), StationKind.Counter, -2.80f, -1.90f, 90f, plate: true),

                    St("s21_plate_3", Oc2Loc.T("접시 3"), StationKind.Counter, 2.80f, -0.50f, -90f, plate: true),
                    St("s21_plate_4", Oc2Loc.T("접시 4"), StationKind.Counter, 2.80f, -1.20f, -90f, plate: true),
                    St("s21_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 2.80f, -1.90f, -90f)
                }
            };
        }

        private static KitchenCourseSpec BuildStory22()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-2-2",
                courseId = "course_story_2_2_sky_pasta",
                titleKo = Oc2Loc.T("스토리 2-2 · 열기구 해산물 파스타"),
                theme = KitchenTheme.SkyGondola22,
                roundDurationSeconds = 210f,
                halfX = 5.6f,
                halfZ = 3.55f,
                gridStep = 0.68f,
                star1Threshold = 180,
                star2Threshold = 240,
                star3Threshold = 340,
                star4Threshold = 750,
                autoCleanReturnedPlates = true,
                chef1Spawn = new Vector3(-4.00f, 0f, -0.45f),
                chef2Spawn = new Vector3(2.45f, 0f, 0.35f),
                recipes = new[]
                {
                    Recipe("pasta_beef", Oc2Loc.T("미트 파스타"), new[] { "pasta:cooked", "beef:cooked" }, new[] { "pasta", "cooked_beef" }, 120, 78f),
                    Recipe("pasta_seafood", Oc2Loc.T("해산물 파스타"), new[] { "pasta:cooked", "shrimp:cooked", "fish:cooked" }, new[] { "pasta", "shrimp", "fish" }, 145, 86f)
                },
                stations = new[]
                {
                    // Left Fixed Serve Deck (around -4.2, -0.7)
                    St("s22_serve_nw", Oc2Loc.T("좌측 상단 작업대"), StationKind.Counter, -5.25f, 0.35f, 90f),
                    St("s22_serving", Oc2Loc.T("하늘 배식대"), StationKind.ServingPass, -5.25f, -0.70f, 90f),
                    St("s22_serve_sw", Oc2Loc.T("좌측 하단 작업대"), StationKind.Counter, -5.25f, -1.75f, 90f),
                    St("s22_crate_beef", Oc2Loc.T("소고기 상자"), StationKind.Crate, -4.55f, -1.75f, 0f, crateIng: "beef"),
                    St("s22_serve_bot", Oc2Loc.T("하단 작업대"), StationKind.Counter, -3.85f, -1.75f, 0f),
                    St("s22_crate_pasta", Oc2Loc.T("파스타 상자"), StationKind.Crate, -3.15f, -1.75f, 0f, crateIng: "pasta"),

                    // Center Moving Prep Deck (around -1.4, -0.7)
                    St("s22_prep_board1", Oc2Loc.T("이동 도마 1"), StationKind.ChoppingBoard, -2.45f, 0.35f, 180f),
                    St("s22_prep_top1", Oc2Loc.T("이동 작업대 1"), StationKind.Counter, -1.75f, 0.35f, 180f),
                    St("s22_prep_top2", Oc2Loc.T("이동 작업대 2"), StationKind.Counter, -1.05f, 0.35f, 180f),
                    St("s22_prep_board2", Oc2Loc.T("이동 도마 2"), StationKind.ChoppingBoard, -0.35f, 0.35f, 180f),
                    St("s22_prep_shrimp", Oc2Loc.T("새우 상자"), StationKind.Crate, -2.45f, -1.75f, 0f, crateIng: "shrimp"),
                    St("s22_prep_bot1", Oc2Loc.T("이동 하단 1"), StationKind.Counter, -1.75f, -1.75f, 0f),
                    St("s22_prep_bot2", Oc2Loc.T("이동 하단 2"), StationKind.Counter, -1.05f, -1.75f, 0f),
                    St("s22_prep_fish", Oc2Loc.T("생선 상자"), StationKind.Crate, -0.35f, -1.75f, 0f, crateIng: "fish"),

                    // Right Fixed Cook Deck (around +2.45, +0.35)
                    St("s22_cook_nw", Oc2Loc.T("작업대"), StationKind.Counter, 1.05f, 1.75f, 180f),
                    St("s22_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 1.75f, 1.75f, 180f, ext: true),
                    St("s22_plate_1", Oc2Loc.T("접시 1"), StationKind.Counter, 2.45f, 1.75f, 180f, plate: true),
                    St("s22_hob_pot1", Oc2Loc.T("파스타 냄비 1"), StationKind.StovePot, 3.15f, 1.75f, 180f, pot: true),
                    St("s22_hob_pan1", Oc2Loc.T("프라이팬 1"), StationKind.StovePan, 1.05f, 1.05f, 90f, pan: true),
                    St("s22_plate_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 1.05f, 0.35f, 90f),
                    St("s22_hob_pot2", Oc2Loc.T("파스타 냄비 2"), StationKind.StovePot, 1.75f, -1.05f, 0f, pot: true),
                    St("s22_plate_3", Oc2Loc.T("접시 3"), StationKind.Counter, 2.45f, -1.05f, 0f, plate: true),
                    St("s22_cook_se", Oc2Loc.T("하단 작업대"), StationKind.Counter, 3.15f, -1.05f, 0f),
                    St("s22_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 3.85f, -1.05f, -90f),
                    St("s22_hob_pan2", Oc2Loc.T("프라이팬 2"), StationKind.StovePan, 3.85f, 1.05f, -90f, pan: true),
                    St("s22_plate_2", Oc2Loc.T("접시 2"), StationKind.Counter, 3.85f, 0.35f, -90f, plate: true),
                    St("s22_hob_pan3", Oc2Loc.T("프라이팬 3"), StationKind.StovePan, 3.85f, -0.35f, -90f, pan: true)
                }
            };
        }

        private static KitchenCourseSpec BuildStory23()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-2-3",
                courseId = "course_story_2_3_shuttle_pasta",
                titleKo = Oc2Loc.T("스토리 2-3 · 움직이는 전달 바구니"),
                theme = KitchenTheme.SkyShuttle23,
                roundDurationSeconds = 210f,
                halfX = 5.65f,
                halfZ = 4.2f,
                gridStep = 0.68f,
                star1Threshold = 120,
                star2Threshold = 180,
                star3Threshold = 260,
                star4Threshold = 700,
                autoCleanReturnedPlates = false,
                chef1Spawn = new Vector3(-3.50f, 0f, 0.35f),
                chef2Spawn = new Vector3(3.15f, 0f, 0.70f),
                recipes = new[]
                {
                    Recipe("pasta_mushroom", Oc2Loc.T("버섯 파스타"), new[] { "pasta:cooked", "mushroom:cooked" }, new[] { "pasta", "mushroom" }, 115, 76f),
                    Recipe("pasta_beef", Oc2Loc.T("미트 파스타"), new[] { "pasta:cooked", "beef:cooked" }, new[] { "pasta", "cooked_beef" }, 120, 78f)
                },
                stations = new[]
                {
                    // Left Balloon Kitchen (center -3.5, +0.35)
                    St("s23_left_nw", Oc2Loc.T("좌측 상단 작업대"), StationKind.Counter, -5.25f, 2.10f, 180f),
                    St("s23_crate_pasta", Oc2Loc.T("파스타 상자"), StationKind.Crate, -4.55f, 2.10f, 180f, crateIng: "pasta"),
                    St("s23_crate_mushroom", Oc2Loc.T("버섯 상자"), StationKind.Crate, -3.85f, 2.10f, 180f, crateIng: "mushroom"),
                    St("s23_crate_beef", Oc2Loc.T("소고기 상자"), StationKind.Crate, -3.15f, 2.10f, 180f, crateIng: "beef"),
                    St("s23_sink", Oc2Loc.T("싱크대"), StationKind.Sink, -2.10f, 2.10f, 180f),
                    St("s23_serving", Oc2Loc.T("하늘 배식대"), StationKind.ServingPass, -5.25f, 1.05f, 90f),
                    St("s23_plate_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, -5.25f, 0.00f, 90f),
                    St("s23_left_board", Oc2Loc.T("왼쪽 도마"), StationKind.ChoppingBoard, -1.75f, -1.40f, 0f),

                    // Right Balloon Kitchen (center +3.15, +0.70)
                    St("s23_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 1.05f, 2.80f, 180f, ext: true),
                    St("s23_hob_pan1", Oc2Loc.T("프라이팬 1"), StationKind.StovePan, 1.75f, 2.80f, 180f, pan: true),
                    St("s23_hob_pan2", Oc2Loc.T("프라이팬 2"), StationKind.StovePan, 2.45f, 2.80f, 180f, pan: true),
                    St("s23_right_top", Oc2Loc.T("상단 작업대"), StationKind.Counter, 3.15f, 2.80f, 180f),
                    St("s23_hob_pot1", Oc2Loc.T("파스타 냄비 1"), StationKind.StovePot, 3.85f, 2.80f, 180f, pot: true),
                    St("s23_hob_pot2", Oc2Loc.T("파스타 냄비 2"), StationKind.StovePot, 4.55f, 2.80f, 180f, pot: true),
                    St("s23_right_ne", Oc2Loc.T("우측 상단 작업대"), StationKind.Counter, 5.25f, 2.80f, 180f),
                    St("s23_plate_1", Oc2Loc.T("접시 1"), StationKind.Counter, 1.05f, 2.10f, 90f, plate: true),
                    St("s23_plate_2", Oc2Loc.T("접시 2"), StationKind.Counter, 1.05f, 1.40f, 90f, plate: true),
                    St("s23_right_e", Oc2Loc.T("우측 작업대"), StationKind.Counter, 5.25f, 2.10f, -90f),
                    St("s23_plate_3", Oc2Loc.T("접시 3"), StationKind.Counter, 5.25f, 1.40f, -90f, plate: true),
                    St("s23_plate_4", Oc2Loc.T("접시 4"), StationKind.Counter, 5.25f, 0.70f, -90f, plate: true),
                    St("s23_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 5.25f, 0.00f, -90f),
                    St("s23_right_se", Oc2Loc.T("우측 하단 작업대"), StationKind.Counter, 5.25f, -0.70f, 0f),
                    St("s23_right_board", Oc2Loc.T("오른쪽 도마"), StationKind.ChoppingBoard, 4.55f, -0.70f, 0f),

                    // Moving Shuttle Basket counters (parented to ShuttlePivot)
                    St("s23_shuttle_1", Oc2Loc.T("이동 전달대 1"), StationKind.Counter, -1.05f, -2.05f, 0f),
                    St("s23_shuttle_2", Oc2Loc.T("이동 전달대 2"), StationKind.Counter, -0.35f, -2.05f, 0f),
                    St("s23_shuttle_3", Oc2Loc.T("이동 전달대 3"), StationKind.Counter, 0.35f, -2.05f, 0f),
                    St("s23_shuttle_4", Oc2Loc.T("이동 전달대 4"), StationKind.Counter, 1.05f, -2.05f, 0f)
                }
            };
        }

        private static KitchenCourseSpec BuildStory24()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-2-4",
                courseId = "course_story_2_4_mine_burrito",
                titleKo = Oc2Loc.T("스토리 2-4 · 광산 부리또 주방"),
                theme = KitchenTheme.MineChasm,
                roundDurationSeconds = 240f,
                halfX = 4.6f,
                halfZ = 3.25f,
                gridStep = 0.68f,
                star1Threshold = 300,
                star2Threshold = 420,
                star3Threshold = 560,
                star4Threshold = 1250,
                timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe,
                autoCleanReturnedPlates = false,
                chef1Spawn = new Vector3(-2.80f, 0f, 0.35f),
                chef2Spawn = new Vector3(2.80f, 0f, -0.35f),
                recipes = new[]
                {
                    Recipe("burrito_beef", Oc2Loc.T("소고기 부리또"), new[] { "tortilla:prepared", "rice:cooked", "beef:cooked" }, new[] { "tortilla", "cooked_rice", "cooked_beef" }, 140, 84f),
                    Recipe("burrito_mushroom", Oc2Loc.T("버섯 부리또"), new[] { "tortilla:prepared", "rice:cooked", "mushroom:cooked" }, new[] { "tortilla", "cooked_rice", "mushroom" }, 135, 82f)
                },
                stations = new[]
                {
                    // Left ledge north row
                    St("s24_left_nw", Oc2Loc.T("좌측 상단 코너"), StationKind.Counter, -4.20f, 2.80f, 180f),
                    St("s24_hob_pot1", Oc2Loc.T("밥 냄비 1"), StationKind.StovePot, -3.50f, 2.80f, 180f, pot: true),
                    St("s24_hob_pot2", Oc2Loc.T("밥 냄비 2"), StationKind.StovePot, -2.80f, 2.80f, 180f, pot: true),
                    St("s24_left_n", Oc2Loc.T("상단 빈 작업대"), StationKind.Counter, -2.10f, 2.80f, 180f),
                    St("s24_left_ne", Oc2Loc.T("좌측 내측 코너"), StationKind.Counter, -1.40f, 2.80f, 180f),

                    // Left outer west wall
                    St("s24_crate_mushroom", Oc2Loc.T("버섯 상자"), StationKind.Crate, -4.20f, 2.10f, 90f, crateIng: "mushroom"),
                    St("s24_crate_tortilla", Oc2Loc.T("토르티야 상자"), StationKind.Crate, -4.20f, 1.40f, 90f, crateIng: "tortilla"),
                    St("s24_left_wc", Oc2Loc.T("서측 작업대"), StationKind.Counter, -4.20f, 0.70f, 90f),
                    St("s24_plate_1", Oc2Loc.T("접시 1"), StationKind.Counter, -4.20f, 0.00f, 90f, plate: true),
                    St("s24_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, -4.20f, -0.70f, 90f),
                    St("s24_serving", Oc2Loc.T("광산 배식대"), StationKind.ServingPass, -4.20f, -1.75f, 90f),
                    St("s24_left_sw", Oc2Loc.T("하단 끝 작업대"), StationKind.Counter, -4.20f, -2.80f, 90f),

                    // Left inner chasm bank
                    St("s24_plate_2", Oc2Loc.T("접시 2"), StationKind.Counter, -1.40f, 2.10f, -90f, plate: true),
                    St("s24_left_ec", Oc2Loc.T("내측 빈 작업대"), StationKind.Counter, -1.40f, 1.40f, -90f),
                    St("s24_plate_3", Oc2Loc.T("접시 3"), StationKind.Counter, -1.40f, 0.70f, -90f, plate: true),

                    // Right outer east bank
                    St("s24_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 4.20f, 2.80f, -90f, ext: true),
                    St("s24_sink", Oc2Loc.T("싱크대"), StationKind.Sink, 4.20f, 1.75f, -90f),
                    St("s24_right_ec", Oc2Loc.T("우측 작업대"), StationKind.Counter, 4.20f, 0.70f, -90f),
                    St("s24_hob_pan1", Oc2Loc.T("프라이팬 1"), StationKind.StovePan, 4.20f, 0.00f, -90f, pan: true),
                    St("s24_hob_pan2", Oc2Loc.T("프라이팬 2"), StationKind.StovePan, 4.20f, -0.70f, -90f, pan: true),
                    St("s24_crate_beef", Oc2Loc.T("소고기 상자"), StationKind.Crate, 4.20f, -1.40f, -90f, crateIng: "beef"),
                    St("s24_crate_rice", Oc2Loc.T("쌀 상자"), StationKind.Crate, 4.20f, -2.10f, -90f, crateIng: "rice"),
                    St("s24_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 4.20f, -2.80f, -90f),

                    // Right inner chasm bank
                    St("s24_board_1", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, 1.40f, -0.70f, 90f),
                    St("s24_board_2", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, 1.40f, -1.40f, 90f),
                    St("s24_plate_4", Oc2Loc.T("접시 4"), StationKind.Counter, 1.40f, -2.10f, 90f, plate: true)
                }
            };
        }

        private static KitchenCourseSpec BuildStory25()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-2-5",
                courseId = "course_story_2_5_mine_rail_burrito",
                titleKo = Oc2Loc.T("스토리 2-5 · 광산 레일카트 주방"),
                theme = KitchenTheme.CrystalMine,
                roundDurationSeconds = 210f,
                halfX = 5.65f,
                halfZ = 2.85f,
                gridStep = 0.68f,
                star1Threshold = 220,
                star2Threshold = 300,
                star3Threshold = 400,
                star4Threshold = 800,
                autoCleanReturnedPlates = false,
                chef1Spawn = new Vector3(-3.85f, 0f, 1.40f),
                chef2Spawn = new Vector3(3.85f, 0f, -1.40f),
                recipes = new[]
                {
                    Recipe("burrito_chicken", Oc2Loc.T("치킨 부리또"), new[] { "tortilla:prepared", "rice:cooked", "chicken:cooked" }, new[] { "tortilla", "cooked_rice", "cooked_chicken" }, 140, 84f),
                    Recipe("burrito_beef", Oc2Loc.T("소고기 부리또"), new[] { "tortilla:prepared", "rice:cooked", "beef:cooked" }, new[] { "tortilla", "cooked_rice", "cooked_beef" }, 140, 84f)
                },
                stations = new[]
                {
                    // Left Kitchen North
                    St("s25_l_nw", Oc2Loc.T("좌측 상단 코너"), StationKind.Counter, -5.25f, 2.45f, 180f),
                    St("s25_l_n1", Oc2Loc.T("좌측 상단 1"), StationKind.Counter, -4.55f, 2.45f, 180f),
                    St("s25_hob_pot1", Oc2Loc.T("밥 냄비 1"), StationKind.StovePot, -3.85f, 2.45f, 180f, pot: true),
                    St("s25_l_n2", Oc2Loc.T("좌측 상단 2"), StationKind.Counter, -3.15f, 2.45f, 180f),
                    St("s25_l_n3", Oc2Loc.T("좌측 상단 3"), StationKind.Counter, -2.45f, 2.45f, 180f),
                    St("s25_hob_pot2", Oc2Loc.T("밥 냄비 2"), StationKind.StovePot, -1.75f, 2.45f, 180f, pot: true),
                    St("s25_l_ne", Oc2Loc.T("좌측 우상단 코너"), StationKind.Counter, -1.05f, 2.45f, 180f),

                    // Left Kitchen West
                    St("s25_sink", Oc2Loc.T("싱크대"), StationKind.Sink, -5.25f, 1.40f, 90f),
                    St("s25_l_w2", Oc2Loc.T("서측 중단 작업대"), StationKind.Counter, -5.25f, -0.35f, 90f),
                    St("s25_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, -5.25f, -1.05f, 90f, ext: true),
                    St("s25_l_sww", Oc2Loc.T("서측 하단 작업대"), StationKind.Counter, -5.25f, -1.75f, 90f),
                    St("s25_l_swc", Oc2Loc.T("좌측 하단 코너"), StationKind.Counter, -5.25f, -2.45f, 90f),

                    // Left Mid Bar (z = -0.35)
                    St("s25_l_mid1", Oc2Loc.T("중앙 작업대 1"), StationKind.Counter, -4.55f, -0.35f, 180f),
                    St("s25_plate_1", Oc2Loc.T("접시 1"), StationKind.Counter, -3.85f, -0.35f, 180f, plate: true),
                    St("s25_l_mid2", Oc2Loc.T("중앙 작업대 2"), StationKind.Counter, -3.15f, -0.35f, 180f),
                    St("s25_plate_2", Oc2Loc.T("접시 2"), StationKind.Counter, -2.45f, -0.35f, 180f, plate: true),

                    // Left South Chopping Boards (z = -2.45)
                    St("s25_board_1", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, -4.55f, -2.45f, 0f),
                    St("s25_l_s1", Oc2Loc.T("하단 작업대 1"), StationKind.Counter, -3.85f, -2.45f, 0f),
                    St("s25_board_2", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, -3.15f, -2.45f, 0f),
                    St("s25_l_s2", Oc2Loc.T("하단 작업대 2"), StationKind.Counter, -2.45f, -2.45f, 0f),
                    St("s25_board_3", Oc2Loc.T("도마 3"), StationKind.ChoppingBoard, -1.75f, -2.45f, 0f),
                    St("s25_l_se", Oc2Loc.T("좌측 하단 끝"), StationKind.Counter, -1.05f, -2.45f, 0f),

                    // Right Kitchen North (z = +2.45)
                    St("s25_r_nw", Oc2Loc.T("우측 좌상단 코너"), StationKind.Counter, 1.05f, 2.45f, 180f),
                    St("s25_r_n1", Oc2Loc.T("우측 상단 1"), StationKind.Counter, 1.75f, 2.45f, 180f),
                    St("s25_serving", Oc2Loc.T("광산 배식대"), StationKind.ServingPass, 2.80f, 2.45f, 180f),
                    St("s25_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 3.85f, 2.45f, 180f),
                    St("s25_r_n2", Oc2Loc.T("우측 상단 2"), StationKind.Counter, 4.55f, 2.45f, 180f),
                    St("s25_r_ne", Oc2Loc.T("우측 상단 코너"), StationKind.Counter, 5.25f, 2.45f, 180f),

                    // Right Mid Bar (z = +1.05)
                    St("s25_r_m1", Oc2Loc.T("우측 중앙 1"), StationKind.Counter, 2.45f, 1.05f, 180f),
                    St("s25_plate_3", Oc2Loc.T("접시 3"), StationKind.Counter, 3.15f, 1.05f, 180f, plate: true),
                    St("s25_r_m2", Oc2Loc.T("우측 중앙 2"), StationKind.Counter, 3.85f, 1.05f, 180f),
                    St("s25_plate_4", Oc2Loc.T("접시 4"), StationKind.Counter, 4.55f, 1.05f, 180f, plate: true),

                    // Right East Wall
                    St("s25_r_e1", Oc2Loc.T("동측 상단 1"), StationKind.Counter, 5.25f, 1.75f, -90f),
                    St("s25_r_e2", Oc2Loc.T("동측 상단 2"), StationKind.Counter, 5.25f, 1.05f, -90f),
                    St("s25_r_e4", Oc2Loc.T("동측 중단 작업대"), StationKind.Counter, 5.25f, -0.35f, -90f),
                    St("s25_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 5.25f, -1.05f, -90f),
                    St("s25_r_sew", Oc2Loc.T("동측 하단 작업대"), StationKind.Counter, 5.25f, -1.75f, -90f),
                    St("s25_r_sec", Oc2Loc.T("우측 하단 코너"), StationKind.Counter, 5.25f, -2.45f, -90f),

                    // Right South Pans (z = -2.45)
                    St("s25_r_sw", Oc2Loc.T("우측 좌하단"), StationKind.Counter, 1.05f, -2.45f, 0f),
                    St("s25_hob_pan1", Oc2Loc.T("프라이팬 1"), StationKind.StovePan, 1.75f, -2.45f, 0f, pan: true),
                    St("s25_hob_pan2", Oc2Loc.T("프라이팬 2"), StationKind.StovePan, 2.45f, -2.45f, 0f, pan: true),
                    St("s25_r_sm", Oc2Loc.T("우측 하단 중앙"), StationKind.Counter, 3.15f, -2.45f, 0f),
                    St("s25_hob_pan3", Oc2Loc.T("프라이팬 3"), StationKind.StovePan, 3.85f, -2.45f, 0f, pan: true),
                    St("s25_hob_pan4", Oc2Loc.T("프라이팬 4"), StationKind.StovePan, 4.55f, -2.45f, 0f, pan: true),

                    // Dual Sliding Mine Carts along Z = +0.35
                    St("s25_cart_l_crate_tortilla", Oc2Loc.T("광차 토르티야 상자"), StationKind.Crate, -4.55f, 0.35f, 180f, crateIng: "tortilla"),
                    St("s25_cart_l_crate_beef", Oc2Loc.T("광차 소고기 상자"), StationKind.Crate, -3.85f, 0.35f, 180f, crateIng: "beef"),
                    St("s25_cart_l_crate_chicken", Oc2Loc.T("광차 닭고기 상자"), StationKind.Crate, -3.15f, 0.35f, 180f, crateIng: "chicken"),
                    St("s25_cart_l_crate_rice", Oc2Loc.T("광차 쌀 상자"), StationKind.Crate, -2.45f, 0.35f, 180f, crateIng: "rice"),
                    St("s25_cart_l_worktop", Oc2Loc.T("광차 작업대"), StationKind.Counter, -1.75f, 0.35f, 180f),

                    St("s25_cart_r_worktop", Oc2Loc.T("광차 작업대 R"), StationKind.Counter, 1.75f, 0.35f, 0f),
                    St("s25_cart_r_crate_rice", Oc2Loc.T("광차 쌀 상자 R"), StationKind.Crate, 2.45f, 0.35f, 0f, crateIng: "rice"),
                    St("s25_cart_r_crate_chicken", Oc2Loc.T("광차 닭고기 상자 R"), StationKind.Crate, 3.15f, 0.35f, 0f, crateIng: "chicken"),
                    St("s25_cart_r_crate_beef", Oc2Loc.T("광차 소고기 상자 R"), StationKind.Crate, 3.85f, 0.35f, 0f, crateIng: "beef"),
                    St("s25_cart_r_crate_tortilla", Oc2Loc.T("광차 토르티야 상자 R"), StationKind.Crate, 4.55f, 0.35f, 0f, crateIng: "tortilla")
                }
            };
        }

        private static KitchenCourseSpec BuildStory26()
        {
            return new KitchenCourseSpec
            {
                stageId = "story-2-6",
                courseId = "course_story_2_6_mine_burger",
                titleKo = Oc2Loc.T("스토리 2-6 · 회전 턴테이블 버거"),
                theme = KitchenTheme.MineTurntable,
                roundDurationSeconds = 240f,
                halfX = 5.65f,
                halfZ = 3.20f,
                gridStep = 0.68f,
                star1Threshold = 260,
                star2Threshold = 340,
                star3Threshold = 460,
                star4Threshold = 1180,
                timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe,
                autoCleanReturnedPlates = false,
                chef1Spawn = new Vector3(-4.20f, 0f, 1.40f),
                chef2Spawn = new Vector3(4.20f, 0f, 1.40f),
                recipes = new[]
                {
                    Recipe("burger_basic", Oc2Loc.T("클래식 버거"), new[] { "burger_bun:prepared", "beef:cooked" }, new[] { "burger_bun", "cooked_beef" }, 95, 68f),
                    Recipe("burger_cheese", Oc2Loc.T("치즈버거"), new[] { "burger_bun:prepared", "beef:cooked", "cheese:chopped" }, new[] { "burger_bun", "cooked_beef", "cheese" }, 135, 82f)
                },
                stations = new[]
                {
                    // Fixed North Row (z = +2.80)
                    St("s26_n_w1", Oc2Loc.T("북측 서쪽 1"), StationKind.Counter, -4.90f, 2.80f, 180f),
                    St("s26_n_w2", Oc2Loc.T("북측 서쪽 2"), StationKind.Counter, -4.20f, 2.80f, 180f),
                    St("s26_crate_bun", Oc2Loc.T("버거 번 상자"), StationKind.Crate, -3.50f, 2.80f, 180f, crateIng: "burger_bun"),
                    St("s26_n_m1", Oc2Loc.T("북측 작업대 1"), StationKind.Counter, -2.80f, 2.80f, 180f),
                    St("s26_crate_beef", Oc2Loc.T("소고기 상자"), StationKind.Crate, -2.10f, 2.80f, 180f, crateIng: "beef"),
                    St("s26_n_m2", Oc2Loc.T("북측 작업대 2"), StationKind.Counter, -1.40f, 2.80f, 180f),
                    St("s26_crate_cheese", Oc2Loc.T("치즈 상자"), StationKind.Crate, -0.70f, 2.80f, 180f, crateIng: "cheese"),
                    St("s26_n_c1", Oc2Loc.T("북측 중앙 1"), StationKind.Counter, 0.00f, 2.80f, 180f),
                    St("s26_n_c2", Oc2Loc.T("북측 중앙 2"), StationKind.Counter, 0.70f, 2.80f, 180f),
                    St("s26_ext_stand", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 1.40f, 2.80f, 180f, ext: true),
                    St("s26_n_e1", Oc2Loc.T("북측 동쪽 1"), StationKind.Counter, 2.10f, 2.80f, 180f),
                    St("s26_n_e2", Oc2Loc.T("북측 동쪽 2"), StationKind.Counter, 2.80f, 2.80f, 180f),
                    St("s26_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 3.50f, 2.80f, 180f),
                    St("s26_n_e3", Oc2Loc.T("북측 동쪽 3"), StationKind.Counter, 4.20f, 2.80f, 180f),
                    St("s26_n_e4", Oc2Loc.T("북측 동쪽 4"), StationKind.Counter, 4.90f, 2.80f, 180f),

                    // Fixed West Sink Bank (z = 0)
                    St("s26_left_c1", Oc2Loc.T("좌측 작업대 1"), StationKind.Counter, -5.25f, 0.00f, 0f),
                    St("s26_left_c2", Oc2Loc.T("좌측 작업대 2"), StationKind.Counter, -4.55f, 0.00f, 0f),
                    St("s26_sink", Oc2Loc.T("광차 싱크대"), StationKind.Sink, -3.15f, 0.00f, 0f),

                    // Fixed East Chopping Wall (x = +2.80)
                    St("s26_rw_c1", Oc2Loc.T("우측 벽 1"), StationKind.Counter, 2.80f, 2.10f, -90f),
                    St("s26_board_1", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, 2.80f, 1.40f, -90f),
                    St("s26_rw_c2", Oc2Loc.T("우측 벽 2"), StationKind.Counter, 2.80f, 0.70f, -90f),
                    St("s26_board_2", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, 2.80f, 0.00f, -90f),

                    // South-East Service Spur (z = -2.45)
                    St("s26_plate_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 3.15f, -2.45f, 0f),
                    St("s26_serving", Oc2Loc.T("광산 배식대"), StationKind.ServingPass, 4.20f, -2.45f, 0f),

                    // Rotating Turntable 7-Cell Bar (parented to TurntablePivot at 0,0,0)
                    St("s26_rot_pan_1", Oc2Loc.T("회전 프라이팬 1"), StationKind.StovePan, 0.00f, 2.10f, 90f, pan: true),
                    St("s26_rot_plate_1", Oc2Loc.T("회전 접시 1"), StationKind.Counter, 0.00f, 1.40f, 90f, plate: true),
                    St("s26_rot_plate_2", Oc2Loc.T("회전 접시 2"), StationKind.Counter, 0.00f, 0.70f, 90f, plate: true),
                    St("s26_rot_pan_2", Oc2Loc.T("회전 프라이팬 2"), StationKind.StovePan, 0.00f, 0.00f, 90f, pan: true),
                    St("s26_rot_plate_3", Oc2Loc.T("회전 접시 3"), StationKind.Counter, 0.00f, -0.70f, 90f, plate: true),
                    St("s26_rot_plate_4", Oc2Loc.T("회전 접시 4"), StationKind.Counter, 0.00f, -1.40f, 90f, plate: true),
                    St("s26_rot_pan_3", Oc2Loc.T("회전 프라이팬 3"), StationKind.StovePan, 0.00f, -2.10f, 90f, pan: true)
                }
            };
        }
    }
}
