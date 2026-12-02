using UnityEngine;

namespace Overcooked
{
    public static partial class SwampWorldCourses
    {
        /// <summary>
        /// Story 4-6 "광산 식당" (refs/hires/story-4-6): a mine kitchen split by a central chasm. The only footpath
        /// across is a fixed stone bridge near the south edge; a mine-cart counter shuttles over the chasm on a rail
        /// along the north wall, and a two-wagon supply train on the west rail carries the ingredient crates between
        /// two stops. Miners sit at three diner tables along the east side (ServingPass) and are served there.
        /// Dirty plates come back on the east side while the sink is on the west, so plates, ingredients and cooked
        /// food all cross the chasm — by cart, by bridge or thrown.
        /// Menu: beef / chicken burritos (tortilla + cooked rice + pan-cooked meat). Rest pose = t = 0
        /// (cart docked west, supply train at stop A) — see <see cref="Story46Geometry"/>.
        /// </summary>
        private static KitchenCourseSpec Story46()
        {
            const float rowN = Story46Geometry.NorthRowZ;
            const float rowS = Story46Geometry.SouthRowZ;
            const float edgeX = Story46Geometry.EdgeColumnX;
            const float sx = Story46Geometry.SupplyRailX;
            var supplyZ = Story46Geometry.SupplyRestZ;
            var supplyIng = Story46Geometry.SupplyIngredients;
            const float tx = Story46Geometry.TableX;
            var tableZ = Story46Geometry.TableZ;

            return Course(
                "story-4-6", CourseId46, Oc2Loc.T("광산 식당"), KitchenTheme.MineDiner, 210f, 180, 240, 320, 800, false,
                Story46Geometry.HalfX, Story46Geometry.HalfZ, Story46Geometry.GridStep,
                new Vector3(-2.8f, 0f, 0f), new Vector3(2.8f, 0f, 0f),
                new[]
                {
                    Recipe("s46_burrito_beef", Oc2Loc.T("소고기 부리또"), 80, 100f, "tortilla:prepared", "rice:cooked", "beef:cooked"),
                    Recipe("s46_burrito_chicken", Oc2Loc.T("치킨 부리또"), 80, 100f, "tortilla:prepared", "rice:cooked", "chicken:cooked"),
                    // Final QA step 3: the mushroom burrito was missing from the 4-6
                    // pool; its crate rides the supply train (see SupplyIngredients).
                    Recipe("s46_burrito_mushroom", Oc2Loc.T("버섯 부리또"), 80, 100f, "tortilla:prepared", "rice:cooked", "mushroom:cooked")
                },
                new[]
                {
                    // Mine-cart counter on the cross-chasm rail (rest pose: west dock). Carries whatever is placed on it.
                    St("s46_cart_1", StationKind.Counter, Story46Geometry.CartWestDockX, Story46Geometry.RailZ, 180f, label: Oc2Loc.T("광차")),

                    // West supply train (rest pose: stop A). Wagon A = tortilla + rice, wagon B = beef + chicken + mushroom.
                    St("s46_supply_" + supplyIng[0], StationKind.Crate, sx, supplyZ[0], 90f, crate: supplyIng[0]),
                    St("s46_supply_" + supplyIng[1], StationKind.Crate, sx, supplyZ[1], 90f, crate: supplyIng[1]),
                    St("s46_supply_" + supplyIng[2], StationKind.Crate, sx, supplyZ[2], 90f, crate: supplyIng[2]),
                    St("s46_supply_" + supplyIng[3], StationKind.Crate, sx, supplyZ[3], 90f, crate: supplyIng[3]),
                    St("s46_supply_" + supplyIng[4], StationKind.Crate, sx, supplyZ[4], 90f, crate: supplyIng[4]),

                    // West north row: two boards next to the supply train, sink beside the west cart dock.
                    St("s46_board_w1", StationKind.ChoppingBoard, -4.0f, rowN, 180f),
                    St("s46_board_w2", StationKind.ChoppingBoard, -3.2f, rowN, 180f),
                    St("s46_sink", StationKind.Sink, -2.4f, rowN, 180f),

                    // West chasm edge: rice pot, counter, pan, counter (worked from the west).
                    St("s46_pot_w", StationKind.StovePot, -edgeX, 1.0f, -90f),
                    St("s46_counter_w1", StationKind.Counter, -edgeX, 0.2f, -90f),
                    St("s46_pan_w", StationKind.StovePan, -edgeX, -0.6f, -90f),
                    St("s46_counter_w2", StationKind.Counter, -edgeX, -1.4f, -90f),

                    // West south row: clean plate, trash, extinguisher (closest to the west pan).
                    St("s46_plate_sw", StationKind.Counter, -4.0f, rowS, 0f, plate: true),
                    St("s46_trash_w", StationKind.TrashBin, -3.2f, rowS, 0f),
                    St("s46_extinguisher", StationKind.Counter, -2.4f, rowS, 0f, extinguisher: true),

                    // East chasm edge: rice pot, plate, pan, counter (worked from the east).
                    St("s46_pot_e", StationKind.StovePot, edgeX, 1.0f, 90f),
                    St("s46_plate_1", StationKind.Counter, edgeX, 0.2f, 90f, plate: true),
                    St("s46_pan_e", StationKind.StovePan, edgeX, -0.6f, 90f),
                    St("s46_counter_e1", StationKind.Counter, edgeX, -1.4f, 90f),

                    // East north row: dirty plates come back beside the east cart dock, a board for meat sent over raw.
                    St("s46_return", StationKind.PlateReturn, 2.4f, rowN, 180f),
                    St("s46_board_e", StationKind.ChoppingBoard, 3.2f, rowN, 180f),
                    St("s46_trash_e", StationKind.TrashBin, 4.0f, rowN, 180f),

                    // East diner tables (miners seated on the far side) — delivering on any table serves the order.
                    St("s46_table_1", StationKind.ServingPass, tx, tableZ[0], -90f, label: Oc2Loc.T("손님 테이블")),
                    St("s46_table_2", StationKind.ServingPass, tx, tableZ[1], -90f, label: Oc2Loc.T("손님 테이블")),
                    St("s46_table_3", StationKind.ServingPass, tx, tableZ[2], -90f, label: Oc2Loc.T("손님 테이블")),

                    // East south row: counter + clean plates.
                    St("s46_counter_se", StationKind.Counter, 2.4f, rowS, 0f),
                    St("s46_plate_2", StationKind.Counter, 3.2f, rowS, 0f, plate: true),
                    St("s46_plate_3", StationKind.Counter, 4.0f, rowS, 0f, plate: true)
                });
        }
    }

    /// <summary>
    /// Pure geometry / timing for Story 4-6 (shared by Story46Rig, Story46Environment and the EditMode tests).
    /// Frame: +X east, +Z north, metres. The walkable floor never moves; the moving parts (cross-chasm cart and the
    /// west supply train) run on rail beds that chefs cannot enter, so a moving station never overlaps a chef that
    /// stands on walkable floor. Rest pose (t = 0): cart docked west, supply train at stop A.
    /// </summary>
    public static class Story46Geometry
    {
        // ---------------------------------------------------------------- room
        public const float HalfX = 5.6f;
        public const float HalfZ = 3.5f;
        public const float GridStep = 0.8f;
        public const float FloorLimitX = HalfX - 0.15f;
        public const float FloorLimitZ = HalfZ - 0.15f;
        public const float ChefRadius = 0.28f;
        /// <summary>Chef collision half-extent of a station box (gridStep × 0.44, as ChefController).</summary>
        public const float StationHalf = GridStep * 0.44f;
        public const float NorthRowZ = 2.8f;
        public const float SouthRowZ = -2.8f;
        /// <summary>|x| of the two station columns standing on the chasm rims.</summary>
        public const float EdgeColumnX = 1.25f;

        // ---------------------------------------------------------------- chasm + bridge
        /// <summary>Visual rim of the central chasm (|x| below this is open abyss).</summary>
        public const float ChasmHalfWidth = 0.85f;
        /// <summary>Chef centres stay at |x| ≥ this on the two ledges (the body may lean 0.18 m over the rim).</summary>
        public const float LedgeEdgeX = 0.95f;
        public const float BridgeCenterZ = -2.4f;
        /// <summary>Half depth (z) of the stone bridge deck.</summary>
        public const float BridgeHalfDepth = 0.6f;
        /// <summary>Half length (x) of the stone bridge deck (it rests 0.2 m on each rim).</summary>
        public const float BridgeHalfLength = 1.05f;
        public const float BridgeWalkMinZ = -2.9f;
        public const float BridgeWalkMaxZ = -1.9f;

        // ---------------------------------------------------------------- cross-chasm mine cart
        public const float RailZ = NorthRowZ;
        /// <summary>Half gauge of both rail tracks (rail bars at ±this from the track centre line).</summary>
        public const float RailHalfGauge = 0.43f;
        public const float CartWestDockX = -EdgeColumnX;
        public const float CartEastDockX = EdgeColumnX;
        public const float CartDwellSeconds = 4.5f;
        public const float CartTravelSeconds = 2.5f;
        public const float CartLegSeconds = CartDwellSeconds + CartTravelSeconds;
        public const float CartPeriodSeconds = 2f * CartLegSeconds;
        /// <summary>Dock signal turns amber this long before the cart leaves.</summary>
        public const float CartWarnSeconds = 1.2f;
        /// <summary>Cart rail bed (|x| ≤ this, z ≥ CartRailStripMinZ) is not walkable — covers both docks + chef radius.</summary>
        public const float CartRailStripHalfX = 1.9f;
        public const float CartRailStripMinZ = 2.16f;
        public const float WheelRadius = 0.13f;

        // ---------------------------------------------------------------- west supply train
        public const float SupplyRailX = -4.8f;
        /// <summary>The west rail bed (x ≤ this) is not walkable — crates are worked from its east edge.</summary>
        public const float SupplyStripMaxX = -4.16f;
        public const float SupplyStopBOffsetZ = -1.2f;
        public const float SupplyDwellSeconds = 12f;
        public const float SupplyTravelSeconds = 3f;
        public const float SupplyLegSeconds = SupplyDwellSeconds + SupplyTravelSeconds;
        public const float SupplyPeriodSeconds = 2f * SupplyLegSeconds;
        /// <summary>Lead-wagon lamp blinks this long before the train leaves a stop.</summary>
        public const float SupplyWarnSeconds = 2f;
        /// <summary>Crate z at stop A (tortilla, rice, beef, chicken). Stop B adds <see cref="SupplyStopBOffsetZ"/>.</summary>
        public static readonly float[] SupplyRestZ = { 2.0f, 1.2f, 0f, -0.8f, -1.6f };
        public static readonly string[] SupplyIngredients = { "tortilla", "rice", "beef", "chicken", "mushroom" };
        /// <summary>Wagon centres at stop A (A carries tortilla + rice, B carries beef + chicken).</summary>
        public const float SupplyWagonAZ = 1.6f;
        public const float SupplyWagonBZ = -0.8f;
        public const float SupplyWagonLength = 1.6f;
        /// <summary>Wagon B is longer: it carries three crates (beef / chicken / mushroom).</summary>
        public const float SupplyWagonBLength = 2.4f;
        public const float SupplyWagonHalfWidth = 0.42f;
        /// <summary>Buffer stops at both ends of the west rail.</summary>
        public const float SupplyBufferZ = 3.05f;

        // ---------------------------------------------------------------- dining strip (east)
        /// <summary>Customer dining strip (x ≥ this) is not walkable; tables are served from its west edge.</summary>
        public const float DiningStripMinX = 4.16f;
        public const float TableX = 4.8f;
        public static readonly float[] TableZ = { 1.6f, 0f, -1.6f };
        public const float DinerSeatX = 5.36f;

        // ---------------------------------------------------------------- timing

        public static float Smooth01(float u)
        {
            u = Mathf.Clamp01(u);
            return u * u * (3f - 2f * u);
        }

        /// <summary>Cart progress 0 = west dock … 1 = east dock (dwell first, then smoothstep travel).</summary>
        public static float CartProgress01(float t)
        {
            float u = Mathf.Repeat(t, CartPeriodSeconds);
            if (u < CartDwellSeconds) return 0f;
            if (u < CartLegSeconds) return Smooth01((u - CartDwellSeconds) / CartTravelSeconds);
            if (u < CartLegSeconds + CartDwellSeconds) return 1f;
            return 1f - Smooth01((u - CartLegSeconds - CartDwellSeconds) / CartTravelSeconds);
        }

        public static float CartX(float t) => Mathf.Lerp(CartWestDockX, CartEastDockX, CartProgress01(t));

        /// <summary>-1 docked west, +1 docked east, 0 travelling over the chasm.</summary>
        public static int CartDock(float t)
        {
            float u = Mathf.Repeat(t, CartPeriodSeconds);
            if (u < CartDwellSeconds) return -1;
            if (u < CartLegSeconds) return 0;
            if (u < CartLegSeconds + CartDwellSeconds) return 1;
            return 0;
        }

        /// <summary>Seconds until the docked cart leaves (0 while travelling).</summary>
        public static float CartSecondsUntilDeparture(float t)
        {
            float u = Mathf.Repeat(t, CartPeriodSeconds);
            if (u < CartDwellSeconds) return CartDwellSeconds - u;
            if (u < CartLegSeconds) return 0f;
            if (u < CartLegSeconds + CartDwellSeconds) return CartLegSeconds + CartDwellSeconds - u;
            return 0f;
        }

        /// <summary>Supply train progress 0 = stop A … 1 = stop B (dwell first, then smoothstep travel).</summary>
        public static float SupplyProgress01(float t)
        {
            float u = Mathf.Repeat(t, SupplyPeriodSeconds);
            if (u < SupplyDwellSeconds) return 0f;
            if (u < SupplyLegSeconds) return Smooth01((u - SupplyDwellSeconds) / SupplyTravelSeconds);
            if (u < SupplyLegSeconds + SupplyDwellSeconds) return 1f;
            return 1f - Smooth01((u - SupplyLegSeconds - SupplyDwellSeconds) / SupplyTravelSeconds);
        }

        /// <summary>Supply train z offset: 0 at stop A, <see cref="SupplyStopBOffsetZ"/> at stop B (dwell first).</summary>
        public static float SupplyOffsetZ(float t) => SupplyStopBOffsetZ * SupplyProgress01(t);

        /// <summary>0 = at stop A, 1 = at stop B, -1 = moving.</summary>
        public static int SupplyStop(float t)
        {
            float u = Mathf.Repeat(t, SupplyPeriodSeconds);
            if (u < SupplyDwellSeconds) return 0;
            if (u < SupplyLegSeconds) return -1;
            if (u < SupplyLegSeconds + SupplyDwellSeconds) return 1;
            return -1;
        }

        /// <summary>Seconds until the supply train leaves its stop (0 while moving).</summary>
        public static float SupplySecondsUntilDeparture(float t)
        {
            float u = Mathf.Repeat(t, SupplyPeriodSeconds);
            if (u < SupplyDwellSeconds) return SupplyDwellSeconds - u;
            if (u < SupplyLegSeconds) return 0f;
            if (u < SupplyLegSeconds + SupplyDwellSeconds) return SupplyLegSeconds + SupplyDwellSeconds - u;
            return 0f;
        }

        public static float SupplyCrateZ(int index, float t) => SupplyRestZ[index] + SupplyOffsetZ(t);

        /// <summary>Wagon centre z (0 = wagon A, 1 = wagon B) at time t.</summary>
        public static float SupplyWagonZ(int wagon, float t) => (wagon == 0 ? SupplyWagonAZ : SupplyWagonBZ) + SupplyOffsetZ(t);

        /// <summary>
        /// Dock signal on the west (<paramref name="side"/> = -1) or east (+1) end of the cart rail:
        /// 0 = red (cart away), 1 = green (cart docked here), 2 = amber (docked here, leaving within <see cref="CartWarnSeconds"/>).
        /// </summary>
        public static int DockSignal(int side, float t)
        {
            if (CartDock(t) != side) return 0;
            return CartSecondsUntilDeparture(t) <= CartWarnSeconds ? 2 : 1;
        }

        /// <summary>Wagon lamp: 0 = parked (green), 1 = leaving within <see cref="SupplyWarnSeconds"/> (blinking amber), 2 = moving (amber).</summary>
        public static int SupplyLamp(float t)
        {
            if (SupplyStop(t) < 0) return 2;
            return SupplySecondsUntilDeparture(t) <= SupplyWarnSeconds ? 1 : 0;
        }

        /// <summary>3 Hz on/off square wave used by the blinking warning lamps.</summary>
        public static bool BlinkOn(float t) => Mathf.Repeat(t * 3f, 1f) < 0.5f;

        // ---------------------------------------------------------------- walkability

        /// <summary>
        /// Floor walkability for a chef centre (station boxes not included). Two ochre ledges and the stone bridge;
        /// the chasm, the cart rail bed, the west supply rail bed and the east dining strip are not walkable.
        /// The floor itself never moves, so this is valid at every time.
        /// </summary>
        public static bool IsWalkable(float x, float z)
        {
            if (Mathf.Abs(x) > FloorLimitX || Mathf.Abs(z) > FloorLimitZ) return false;
            if (x <= SupplyStripMaxX) return false;
            if (x >= DiningStripMinX) return false;
            float ax = Mathf.Abs(x);
            if (ax < LedgeEdgeX) return z >= BridgeWalkMinZ && z <= BridgeWalkMaxZ;
            if (ax <= CartRailStripHalfX && z >= CartRailStripMinZ) return false;
            return true;
        }

        public static bool IsWalkableAtRest(float x, float z) => IsWalkable(x, z);

        /// <summary>True over open abyss (inside the chasm rims and off the bridge deck).</summary>
        public static bool IsOverChasm(float x, float z) =>
            Mathf.Abs(x) < ChasmHalfWidth && !(z >= BridgeCenterZ - BridgeHalfDepth && z <= BridgeCenterZ + BridgeHalfDepth);

        /// <summary>True when a chef disc at (px,pz) overlaps the chef-collision box of a station centred at (cx,cz).</summary>
        public static bool OverlapsStation(float px, float pz, float cx, float cz, float radius = ChefRadius)
        {
            float dx = Mathf.Max(0f, Mathf.Abs(px - cx) - StationHalf);
            float dz = Mathf.Max(0f, Mathf.Abs(pz - cz) - StationHalf);
            return dx * dx + dz * dz < radius * radius;
        }

        /// <summary>Pushes a chef overlapping the cart (at <paramref name="cartX"/>) out to the south side of the rail bed.</summary>
        public static Vector2 PushOutOfCart(Vector2 chef, float cartX)
        {
            if (!OverlapsStation(chef.x, chef.y, cartX, RailZ)) return chef;
            return new Vector2(chef.x, RailZ - StationHalf - ChefRadius - 0.02f);
        }

        /// <summary>Pushes a chef overlapping a supply crate (centre z <paramref name="crateZ"/>) out to the east side of the rail bed.</summary>
        public static Vector2 PushOutOfSupplyCrate(Vector2 chef, float crateZ)
        {
            if (!OverlapsStation(chef.x, chef.y, SupplyRailX, crateZ)) return chef;
            return new Vector2(SupplyRailX + StationHalf + ChefRadius + 0.02f, chef.y);
        }

        /// <summary>True when (x,z) lies on the cart deck at cart position <paramref name="cartX"/>.</summary>
        public static bool IsOnCart(float x, float z, float cartX) =>
            Mathf.Abs(x - cartX) <= RailHalfGauge && Mathf.Abs(z - RailZ) <= RailHalfGauge;

        /// <summary>True when (x,z) lies on one of the two supply wagons at train offset <paramref name="offsetZ"/>.</summary>
        public static bool IsOnSupplyTrain(float x, float z, float offsetZ)
        {
            if (Mathf.Abs(x - SupplyRailX) > SupplyWagonHalfWidth) return false;
            float halfA = SupplyWagonLength * 0.5f;
            float halfB = SupplyWagonBLength * 0.5f;
            return Mathf.Abs(z - (SupplyWagonAZ + offsetZ)) <= halfA || Mathf.Abs(z - (SupplyWagonBZ + offsetZ)) <= halfB;
        }
    }
}
