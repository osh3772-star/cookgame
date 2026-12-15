using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Single-source Overcooked! 2 toy-diorama color palette used across materials, VFX, lights, and UI.
    /// Avoids default engine gray/white anywhere in scenes or widgets.
    /// </summary>
    public static class Oc2Palette
    {
        public static Color Hex(string hex, float alpha = 1f)
        {
            if (string.IsNullOrEmpty(hex)) return new Color(0.95f, 0.85f, 0.7f, alpha);
            if (ColorUtility.TryParseHtmlString(hex.StartsWith("#") ? hex : "#" + hex, out var c))
            {
                c.a = alpha;
                return c;
            }
            return new Color(0.95f, 0.85f, 0.7f, alpha);
        }

        // Architectural & Floor surfaces
        public static readonly Color CastleTileCobalt = Hex("#35537A");
        public static readonly Color CastleTileCobaltLight = Hex("#476B98");
        public static readonly Color CastleGroutCream = Hex("#C9D3DF");
        public static readonly Color CastleStoneWall = Hex("#B9C4D0");
        public static readonly Color RoyalRunnerRed = Hex("#B8292F");
        public static readonly Color RoyalGoldTrim = Hex("#F4BD3E");
        public static readonly Color CourtyardCobble = Hex("#7A8496");
        public static readonly Color CourtyardGrass = Hex("#5D9E4A");

        public static readonly Color BistroOakLight = Hex("#C6894E");
        public static readonly Color BistroOakDark = Hex("#9F6532");
        public static readonly Color BistroWarmPlaster = Hex("#F2E4CE");
        public static readonly Color BistroLanternAmber = Hex("#FFB347");
        public static readonly Color BistroWineAwning = Hex("#8E2C36");

        public static readonly Color BalloonWoodDeck = Hex("#B57845");
        public static readonly Color BalloonBrassRail = Hex("#E2AE46");
        public static readonly Color SkyHorizonTop = Hex("#5AA9E6");
        public static readonly Color SkyHorizonMid = Hex("#A9DCFF");
        public static readonly Color SkyGroundWarm = Hex("#FFE3BD");
        public static readonly Color CloudPuffWhite = Hex("#F8FBFF");

        // Kitchen stations & props
        public static readonly Color CounterSageBody = Hex("#2E6F65");
        public static readonly Color CounterTimberBody = Hex("#9A5B32");
        public static readonly Color CounterTopButcher = Hex("#D89E63");
        public static readonly Color CounterTopSlate = Hex("#4B5565");
        public static readonly Color BrushedSteel = Hex("#CED6DF");
        public static readonly Color CrispPlateCream = Hex("#F7F3EA");
        public static readonly Color DirtyPlateTint = Hex("#B4A58C");
        public static readonly Color CrateAmberWood = Hex("#B97538");
        public static readonly Color ServingBeltsDark = Hex("#3B3F4C");
        public static readonly Color ServingStripGold = Hex("#F7C948");

        // World Map & Water
        public static readonly Color StylizedWaterShallow = Hex("#3AB5C8");
        public static readonly Color StylizedWaterDeep = Hex("#1F7FA3");
        public static readonly Color TruckRedBody = Hex("#E04538");

        // Chefs
        public static readonly Color Chef1Blue = Hex("#2474E8");
        public static readonly Color Chef1RingCyan = Hex("#3BE8FF");
        public static readonly Color Chef2Coral = Hex("#E84338");
        public static readonly Color Chef2RingGold = Hex("#FFD23F");

        // Lighting
        public static readonly Color WarmKeySun = Hex("#FFF0D2");
        public static readonly Color CoolSkyFill = Hex("#94C8FF");
        public static readonly Color WarmGroundBounce = Hex("#4B3325");
        public static readonly Color CandleTorchLight = Hex("#FFA745");

        // HUD & Typography
        public static readonly Color HudParchment = Hex("#FFF7E4");
        public static readonly Color HudParchmentBorder = Hex("#D7A96D");
        public static readonly Color HudPanelNavy = Hex("#182940", 0.92f);
        public static readonly Color HudPanelWarmDark = Hex("#261B16", 0.90f);
        public static readonly Color HudPanelSlate = Hex("#21344D", 0.90f);
        public static readonly Color HudCardCream = Hex("#FFFBF2");
        public static readonly Color HudTextEspresso = Hex("#342218");
        public static readonly Color HudTextLight = Hex("#FFF9EE");
        public static readonly Color HudTextMuted = Hex("#C9D6E8");
        public static readonly Color AccentGold = Hex("#FFC83D");
        public static readonly Color AccentOrange = Hex("#F97316");
        public static readonly Color MinigameViolet = Hex("#A855F7");
        public static readonly Color MinigameVioletDeep = Hex("#6D28D9");
        public static readonly Color MinigameVioletSoft = Hex("#F0E1FF");
        public static readonly Color StatusEmerald = Hex("#37C864");
        public static readonly Color StatusAmber = Hex("#F59E0B");
        public static readonly Color StatusDanger = Hex("#EF4444");
        public static readonly Color TransitionScrim = Hex("#121A28", 1f);
    }
}
