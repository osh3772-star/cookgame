using UnityEngine;

namespace Overcooked
{
    public static partial class SwampWorldCourses
    {
        /// <summary>
        /// Story 4-4 "늪 강" — a glowing swamp river splits the kitchen into a WEST and an EAST stone island,
        /// joined by two log bridges (north / south). Periodic wind gusts push chefs and loose ingredients
        /// east or west (see <see cref="Story44Geometry"/>). Layout follows refs/hires/story-4-4:
        /// chicken / sink / trash / one fryer / one board on the west, potato / serving / plate return /
        /// extinguisher / one fryer / one board on the east, so fried food and plates cross the bridges.
        /// Star targets 220 / 280 / 380 / 800 from the loading card, 3:30 round.
        /// </summary>
        private static KitchenCourseSpec Story44() => Course(
            "story-4-4", CourseId44, Oc2Loc.T("늪 강"), KitchenTheme.SwampRiver, 210f, 220, 280, 380, 800, autoClean: false,
            halfX: Story44Geometry.HalfX, halfZ: Story44Geometry.HalfZ, gridStep: Story44Geometry.GridStep,
            chef1Spawn: new Vector3(-3.2f, 0f, 1.4f),
            chef2Spawn: new Vector3(3.2f, 0f, -1.4f),
            recipes: new[]
            {
                Recipe("s44_chicken_chips", Oc2Loc.T("치킨 앤 칩스"), 60, 95f, "chicken:cooked", "potato:cooked"),
                Recipe("s44_fried_chicken", Oc2Loc.T("닭튀김"), 35, 85f, "chicken:cooked"),
                Recipe("s44_chips", Oc2Loc.T("감자튀김"), 30, 85f, "potato:cooked")
            },
            stations: new[]
            {
                // ---- WEST island: north row (back wall)
                St("s44_trash", StationKind.TrashBin, -5.2f, 3.1f, 180f),
                St("s44_counter_w1", StationKind.Counter, -4.4f, 3.1f, 180f),
                St("s44_crate_chicken", StationKind.Crate, -3.6f, 3.1f, 180f, crate: "chicken"),
                St("s44_sink", StationKind.Sink, -2.8f, 3.1f, 180f),
                St("s44_counter_w2", StationKind.Counter, -2.0f, 3.1f, 180f),
                // west column + free chopping island
                St("s44_plate_w", StationKind.Counter, -5.2f, -0.4f, 90f, plate: true),
                St("s44_counter_w3", StationKind.Counter, -5.2f, -1.2f, 90f),
                St("s44_board_w", StationKind.ChoppingBoard, -4.0f, 0.4f, 0f),
                // south row (front)
                St("s44_counter_w4", StationKind.Counter, -5.2f, -3.1f, 0f),
                St("s44_counter_w5", StationKind.Counter, -4.4f, -3.1f, 0f),
                St("s44_fryer_w", StationKind.Fryer, -3.6f, -3.1f, 0f),
                St("s44_counter_w6", StationKind.Counter, -2.8f, -3.1f, 0f),

                // ---- EAST island: north row
                St("s44_counter_e1", StationKind.Counter, 2.0f, 3.1f, 180f),
                St("s44_fryer_e", StationKind.Fryer, 2.8f, 3.1f, 180f),
                St("s44_counter_e2", StationKind.Counter, 3.6f, 3.1f, 180f),
                St("s44_extinguisher", StationKind.Counter, 4.4f, 3.1f, 180f, extinguisher: true),
                St("s44_counter_e3", StationKind.Counter, 5.2f, 3.1f, 180f),
                // east column (plates) + free chopping island
                St("s44_plate_e1", StationKind.Counter, 5.2f, 2.3f, -90f, plate: true),
                St("s44_plate_e2", StationKind.Counter, 5.2f, 1.5f, -90f, plate: true),
                St("s44_board_e", StationKind.ChoppingBoard, 4.0f, 0.4f, 0f),
                // south row: potato, double serving hatch, plate return
                St("s44_crate_potato", StationKind.Crate, 2.0f, -3.1f, 0f, crate: "potato"),
                St("s44_serving_a", StationKind.ServingPass, 2.8f, -3.1f, 0f),
                St("s44_serving_b", StationKind.ServingPass, 3.6f, -3.1f, 0f),
                St("s44_return", StationKind.PlateReturn, 4.4f, -3.1f, 0f),
                St("s44_counter_e4", StationKind.Counter, 5.2f, -3.1f, 0f)
            });
    }

    /// <summary>Wind gust phase of Story 4-4 (see <see cref="Story44Geometry.PhaseAt"/>).</summary>
    public enum Story44GustPhase
    {
        Calm = 0,
        Warning = 1,
        Gust = 2
    }

    /// <summary>
    /// Pure geometry / timing for Story 4-4 (shared by Story44Rig, Story44Environment and the EditMode tests).
    /// <para>Floor: two stone islands (|x| ≥ <see cref="RiverHalfWidth"/>) split by a north–south river, joined by two
    /// log bridges centred on z = ±1.5. Nothing in the stage moves, so the rest pose is the only pose:
    /// <see cref="IsWalkableAtRest"/> describes where a chef centre may stand at any time.</para>
    /// <para>Gimmick: every <see cref="GustPeriod"/> seconds a wind gust blows along X. Each cycle is
    /// calm → 1.5 s warning (no force, wind streaks appear) → 3 s gust (smooth ramp in / hold / ramp out).
    /// The direction alternates every cycle: east (+1), west (−1), east, ... The rest pose is calm (t = 0).</para>
    /// </summary>
    public static class Story44Geometry
    {
        public const float HalfX = 5.6f;
        public const float HalfZ = 3.5f;
        public const float GridStep = 0.8f;
        public const float RoomMargin = 0.15f;
        public const float ChefRadius = 0.28f;

        // ---- river & islands
        /// <summary>Water channel half width: the river covers |x| &lt; 0.95.</summary>
        public const float RiverHalfWidth = 0.95f;
        /// <summary>Chef centres stay at |x| ≥ this on the islands (bank stones keep their feet dry).</summary>
        public const float BankWalkX = 1.25f;
        /// <summary>A sliding ingredient whose centre crosses |x| &lt; this (off the bridges) tips into the river.</summary>
        public const float ItemLostX = 1.05f;
        /// <summary>Low stone walls guard both banks between the bridges (|z| &lt; BankWallHalfZ, meeting the bridge decks).</summary>
        public const float BankWallHalfZ = 1.02f;
        /// <summary>Island-side face of the bank walls (walls span <see cref="BankWallInnerX"/> .. this).</summary>
        public const float BankWallOuterX = 0.98f;
        public const float BankWallInnerX = 0.80f;
        public const float BankWallHeight = 0.34f;
        public const float ItemRadius = 0.12f;

        // ---- bridges
        public const float BridgeNorthZ = 1.5f;
        public const float BridgeSouthZ = -1.5f;
        /// <summary>Visual deck half width (z) of each log bridge (deck ≈ 0.96 m wide).</summary>
        public const float BridgeDeckHalfWidth = 0.48f;
        /// <summary>Chef-centre band (z) on a bridge; rope rails sit at ±0.56.</summary>
        public const float BridgeWalkHalfWidth = 0.27f;
        /// <summary>Deck half length (x): logs rest on both banks.</summary>
        public const float BridgeHalfLength = 1.34f;
        /// <summary>Chefs walking into the river within this distance of a bridge centre line are steered onto the deck.</summary>
        public const float BridgeFunnelHalfWidth = 0.62f;
        /// <summary>Rope-rail posts stand at (±RailPostX, bridgeZ ± RailOffsetZ), just off the bank (not walkable).</summary>
        public const float RailPostX = 1.02f;
        public const float RailOffsetZ = 0.56f;
        public const float RailPostHeight = 0.98f;

        // ---- gust timing
        public const float GustPeriod = 12f;
        public const float WarningStart = 7.5f;
        public const float GustStart = 9f;
        public const float GustDuration = 3f;
        public const float GustRamp = 0.6f;
        public const float WarningDuration = GustStart - WarningStart;
        /// <summary>Peak chef drift (m/s) — chefs still walk against it at 4.5 m/s.</summary>
        public const float ChefGustSpeed = 1.9f;
        /// <summary>Peak drift of loose floor ingredients (m/s).</summary>
        public const float ItemGustSpeed = 2.4f;

        // ---- wind streak visuals (driven by the rig from the same clock)
        public const int StreakCount = 16;
        public const float StreakSpeed = 7.5f;
        public const int LeafCount = 10;

        // ================================================================ floor

        public static bool InRoom(float x, float z) =>
            Mathf.Abs(x) <= HalfX - RoomMargin && Mathf.Abs(z) <= HalfZ - RoomMargin;

        /// <summary>True on the dry stone of either island (chef-centre rule).</summary>
        public static bool OnIsland(float x, float z) => InRoom(x, z) && Mathf.Abs(x) >= BankWalkX;

        /// <summary>True inside the chef-centre band of either bridge.</summary>
        public static bool InBridgeWalkBand(float z) =>
            Mathf.Abs(z - BridgeNorthZ) <= BridgeWalkHalfWidth || Mathf.Abs(z - BridgeSouthZ) <= BridgeWalkHalfWidth;

        /// <summary>True over a bridge deck (z only; decks span |x| ≤ <see cref="BridgeHalfLength"/>).</summary>
        public static bool OnBridgeDeckZ(float z) =>
            Mathf.Abs(z - BridgeNorthZ) <= BridgeDeckHalfWidth || Mathf.Abs(z - BridgeSouthZ) <= BridgeDeckHalfWidth;

        public static bool OnBridge(float x, float z) => Mathf.Abs(x) < BankWalkX && InBridgeWalkBand(z) && InRoom(x, z);

        /// <summary>
        /// Chef-centre walkability (islands + bridge bands). Nothing moves in 4-4, so this is both the rest pose
        /// and the live pose: Story44Rig.IsWalkable returns exactly this. Station footprints are not included.
        /// </summary>
        public static bool IsWalkableAtRest(float x, float z)
        {
            if (!InRoom(x, z)) return false;
            if (Mathf.Abs(x) >= BankWalkX) return true;
            return InBridgeWalkBand(z);
        }

        /// <summary>Centre line z of the bridge closest to <paramref name="z"/>.</summary>
        public static float NearestBridgeZ(float z) =>
            Mathf.Abs(z - BridgeNorthZ) <= Mathf.Abs(z - BridgeSouthZ) ? BridgeNorthZ : BridgeSouthZ;

        /// <summary>True where a loose ingredient would be over open water (off the decks, inside the bank line).</summary>
        public static bool IsOverWater(float x, float z) => Mathf.Abs(x) < ItemLostX && !OnBridgeDeckZ(z);

        // ================================================================ gusts

        public static int CycleIndex(float t) => Mathf.FloorToInt(t / GustPeriod);

        public static float CycleTime(float t) => Mathf.Repeat(t, GustPeriod);

        public static Story44GustPhase PhaseAt(float t)
        {
            if (t < 0f) return Story44GustPhase.Calm;
            float u = CycleTime(t);
            if (u < WarningStart) return Story44GustPhase.Calm;
            return u < GustStart ? Story44GustPhase.Warning : Story44GustPhase.Gust;
        }

        /// <summary>Wind direction of the cycle containing <paramref name="t"/>: +1 east (even cycles), −1 west (odd).</summary>
        public static int DirectionAt(float t) => (CycleIndex(Mathf.Max(0f, t)) & 1) == 0 ? 1 : -1;

        /// <summary>Gust strength 0..1: zero while calm / warning, smooth ramp in, hold, smooth ramp out.</summary>
        public static float StrengthAt(float t)
        {
            if (PhaseAt(t) != Story44GustPhase.Gust) return 0f;
            float g = CycleTime(t) - GustStart;
            if (g < GustRamp) return Mathf.SmoothStep(0f, 1f, g / GustRamp);
            float tail = GustDuration - g;
            if (tail < GustRamp) return Mathf.SmoothStep(0f, 1f, Mathf.Max(0f, tail) / GustRamp);
            return 1f;
        }

        /// <summary>(strength 0..1, direction ±1 along X) of the wind at time <paramref name="t"/> (seconds of play).</summary>
        public static (float strength, int direction) GustAt(float t) => (StrengthAt(t), DirectionAt(t));

        /// <summary>Signed wind velocity applied to chefs (m/s along X).</summary>
        public static float ChefDriftVelocityX(float t) => ChefGustSpeed * StrengthAt(t) * DirectionAt(t);

        /// <summary>Signed wind velocity applied to loose floor ingredients (m/s along X).</summary>
        public static float ItemDriftVelocityX(float t) => ItemGustSpeed * StrengthAt(t) * DirectionAt(t);

        /// <summary>
        /// Wind direction over the bridge nearest to height <paramref name="z"/> at
        /// time <paramref name="t"/> (Final QA step 3): the two bridges always blow
        /// opposite ways — when the north bridge blows east, the south blows west.
        /// </summary>
        public static int WindDirectionAt(float t, float z) => DirectionAt(t) * (z >= 0f ? 1 : -1);

        /// <summary>Signed wind velocity applied to a chef standing at height <paramref name="z"/>.</summary>
        public static float ChefDriftVelocityX(float t, float z) => ChefGustSpeed * StrengthAt(t) * WindDirectionAt(t, z);

        /// <summary>Signed wind velocity applied to a loose floor item at height <paramref name="z"/>.</summary>
        public static float ItemDriftVelocityX(float t, float z) => ItemGustSpeed * StrengthAt(t) * WindDirectionAt(t, z);

        /// <summary>
        /// Visibility of the wind streaks 0..1: hidden while calm, fading in over the warning (to 0.45),
        /// then max(0.45, strength) during the gust so the end of the gust fades out.
        /// </summary>
        public static float StreakVisibilityAt(float t)
        {
            switch (PhaseAt(t))
            {
                case Story44GustPhase.Warning:
                    return Mathf.Lerp(0.12f, 0.45f, (CycleTime(t) - WarningStart) / WarningDuration);
                case Story44GustPhase.Gust:
                {
                    float g = CycleTime(t) - GustStart;
                    float s = StrengthAt(t);
                    return g < GustDuration * 0.5f ? Mathf.Max(0.45f, s) : s;
                }
                default:
                    return 0f;
            }
        }

        /// <summary>Start time of the next warning at or after <paramref name="t"/>.</summary>
        public static float NextWarningTime(float t)
        {
            float tc = Mathf.Max(0f, t);
            float start = CycleIndex(tc) * GustPeriod + WarningStart;
            return start >= tc ? start : start + GustPeriod;
        }

        /// <summary>
        /// Deterministic streak X (world) for streak <paramref name="i"/>: each streak slides downwind at
        /// <see cref="StreakSpeed"/> from the start of the warning and wraps across the kitchen width.
        /// </summary>
        public static float StreakX(int i, float t)
        {
            float span = HalfX * 2f + 3f;
            float baseX = Frac(i * 0.6180339f + 0.13f) * span;
            float travel = Mathf.Max(0f, CycleTime(t) - WarningStart) * StreakSpeed * (0.8f + 0.4f * Frac(i * 0.371f));
            float u = Mathf.Repeat(baseX + travel, span);
            return WindDirectionAt(t, StreakZ(i)) > 0 ? -span * 0.5f + u : span * 0.5f - u;
        }

        /// <summary>Lane (world Z) of streak <paramref name="i"/>.</summary>
        public static float StreakZ(int i)
        {
            float lane = (i + 0.5f) / StreakCount;
            return -HalfZ + 0.35f + lane * (HalfZ * 2f - 0.7f) + (Frac(i * 0.437f) - 0.5f) * 0.25f;
        }

        public static float StreakHeight(int i) => 0.38f + 0.85f * Frac(i * 0.7548777f + 0.21f);

        public static float StreakLength(int i) => 0.75f + 0.7f * Frac(i * 0.5698403f + 0.4f);

        /// <summary>
        /// Deterministic position of tumbling leaf <paramref name="i"/> carried by the gust (only shown while
        /// <see cref="StrengthAt"/> &gt; 0). Leaves start upwind when the gust begins and cross the kitchen downwind.
        /// </summary>
        public static Vector3 LeafPosition(int i, float t)
        {
            float span = HalfX * 2f + 3f;
            float u = Mathf.Max(0f, CycleTime(t) - GustStart);
            float baseX = Frac(i * 0.381966f + 0.57f) * span * 0.6f;
            float travel = u * 4.2f * (0.75f + 0.5f * Frac(i * 0.283f));
            float x = Mathf.Repeat(baseX + travel, span);
            float z = -HalfZ + 0.4f + Frac(i * 0.7071068f + 0.3f) * (HalfZ * 2f - 0.8f);
            x = WindDirectionAt(t, z) > 0 ? -span * 0.5f + x : span * 0.5f - x;
            float y = 0.35f + 0.5f * Frac(i * 0.5437f) + 0.18f * Mathf.Sin(u * 5f + i);
            return new Vector3(x, y, z);
        }

        public static float Frac(float v) => v - Mathf.Floor(v);

        // ================================================================ push helpers (pure)

        /// <summary>
        /// Wind drift of a chef centre by <paramref name="vx"/>·<paramref name="dt"/> along X. Never crosses into the
        /// river: off the bridge bands the chef is pinned at the bank line (|x| = <see cref="BankWalkX"/>);
        /// on a bridge band the whole line is walkable, so the chef slides along the bridge. Room walls clamp at
        /// HalfX − chef radius. A non-walkable start is returned unchanged (the rig relocates such chefs).
        /// </summary>
        public static Vector3 DriftChef(Vector3 p, float vx, float dt)
        {
            if (Mathf.Abs(vx) < 1e-6f || dt <= 0f || !IsWalkableAtRest(p.x, p.z)) return p;
            float limit = HalfX - ChefRadius;
            float nx = Mathf.Clamp(p.x + vx * dt, -limit, limit);
            if (!InBridgeWalkBand(p.z))
            {
                if (p.x > 0f && nx < BankWalkX) nx = BankWalkX;
                else if (p.x < 0f && nx > -BankWalkX) nx = -BankWalkX;
            }
            return new Vector3(nx, p.y, p.z);
        }

        /// <summary>
        /// Wind drift of a loose ingredient. Between the bridges the low bank walls stop it; elsewhere an ingredient
        /// whose path reaches open water tips into the river (<paramref name="lost"/> = true, returned point is the
        /// splash point on the water). Bridge decks carry items across. Room walls stop items at HalfX − 0.2.
        /// </summary>
        public static Vector3 StepItem(Vector3 p, float vx, float dt, out bool lost)
        {
            lost = false;
            if (IsOverWater(p.x, p.z))
            {
                lost = true;
                return p;
            }
            if (Mathf.Abs(vx) < 1e-6f || dt <= 0f) return p;
            float limit = HalfX - 0.2f;
            float nx = Mathf.Clamp(p.x + vx * dt, -limit, limit);
            if (OnBridgeDeckZ(p.z)) return new Vector3(nx, p.y, p.z);

            float side = p.x >= 0f ? 1f : -1f;
            float wallStop = BankWallOuterX + ItemRadius;
            bool towardRiver = side > 0f ? nx < p.x : nx > p.x;
            if (towardRiver && Mathf.Abs(p.z) < BankWallHalfZ)
            {
                // Low stone wall between the bridges: the item comes to rest against it.
                if (side * nx < wallStop) nx = side * Mathf.Min(Mathf.Abs(p.x), wallStop);
                return new Vector3(nx, p.y, p.z);
            }
            if (towardRiver && side * nx < ItemLostX)
            {
                lost = true;
                return new Vector3(side * (RiverHalfWidth - 0.15f), p.y, p.z);
            }
            return new Vector3(nx, p.y, p.z);
        }

        /// <summary>
        /// Chef movement clamp: keeps <paramref name="next"/> if walkable; near a bridge mouth a chef walking into the
        /// river is steered toward the deck centre line (funnel); otherwise slides along the edge (per axis) or stays.
        /// Returns a walkable point whenever <paramref name="prev"/> is walkable.
        /// </summary>
        public static Vector3 ClampChef(Vector3 prev, Vector3 next)
        {
            if (IsWalkableAtRest(next.x, next.z)) return next;
            if (!IsWalkableAtRest(prev.x, prev.z)) return next;

            float zc = NearestBridgeZ(prev.z);
            if (Mathf.Abs(prev.z - zc) < BridgeFunnelHalfWidth && Mathf.Abs(next.x) < Mathf.Abs(prev.x)
                && Mathf.Abs(prev.x) < BankWalkX + 0.6f
                && Mathf.Abs(next.x - prev.x) >= 0.5f * Mathf.Abs(next.z - prev.z))
            {
                float step = Mathf.Max(Mathf.Abs(next.x - prev.x), Mathf.Abs(next.z - prev.z));
                float nz = Mathf.MoveTowards(prev.z, zc, step);
                if (IsWalkableAtRest(next.x, nz)) return new Vector3(next.x, next.y, nz);
                if (IsWalkableAtRest(prev.x, nz)) return new Vector3(prev.x, next.y, nz);
            }

            if (IsWalkableAtRest(next.x, prev.z)) return new Vector3(next.x, next.y, prev.z);
            if (IsWalkableAtRest(prev.x, next.z)) return new Vector3(prev.x, next.y, next.z);
            return prev;
        }

        /// <summary>Distance (XZ) from a point to a square station footprint of half extent <paramref name="half"/>.</summary>
        public static float DistanceToBox(float x, float z, float bx, float bz, float half)
        {
            float dx = Mathf.Max(0f, Mathf.Abs(x - bx) - half);
            float dz = Mathf.Max(0f, Mathf.Abs(z - bz) - half);
            return Mathf.Sqrt(dx * dx + dz * dz);
        }

        /// <summary>Smallest distance from (x, z) to any of the first <paramref name="count"/> station footprints (∞ when none).</summary>
        public static float StationClearance(float x, float z, Vector2[] centres, int count, float half)
        {
            float best = float.PositiveInfinity;
            if (centres == null) return best;
            int n = Mathf.Min(count, centres.Length);
            for (int i = 0; i < n; i++)
            {
                float d = DistanceToBox(x, z, centres[i].x, centres[i].y, half);
                if (d < best) best = d;
            }
            return best;
        }

        /// <summary>
        /// Whether the wind may move a body of radius <paramref name="radius"/> from <paramref name="from"/> to
        /// <paramref name="to"/> without pushing it into a station: allowed when the target is clear, when it moves
        /// away from the station it already touches, or when it starts buried inside a footprint (so it can slide out).
        /// </summary>
        public static bool WindMoveClearOfStations(Vector3 from, Vector3 to, float radius, Vector2[] centres, int count, float half)
        {
            float after = StationClearance(to.x, to.z, centres, count, half);
            if (after >= radius - 1e-4f) return true;
            float before = StationClearance(from.x, from.z, centres, count, half);
            return before <= 1e-4f || after > before;
        }

        /// <summary>
        /// How far the tattered wind flags on the bridge posts lift (0 = hanging, 1 = streaming downwind):
        /// a slight stir during the warning, then the gust strength.
        /// </summary>
        public static float FlagLiftAt(float t)
        {
            switch (PhaseAt(t))
            {
                case Story44GustPhase.Warning:
                    // Ramps up from slack so the flags never pop when the warning starts.
                    return 0.32f * Mathf.Clamp01((CycleTime(t) - WarningStart) / WarningDuration);
                case Story44GustPhase.Gust:
                    return Mathf.Max(StrengthAt(t), 0.32f * Mathf.Clamp01((GustStart + GustDuration - CycleTime(t)) / GustRamp));
                default:
                    return 0f;
            }
        }
    }
}
