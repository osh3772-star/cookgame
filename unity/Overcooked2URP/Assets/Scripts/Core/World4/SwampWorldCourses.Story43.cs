using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    public static partial class SwampWorldCourses
    {
        /// <summary>
        /// Story 4-3 "늪지 캠프" (refs/hires/story-4-3): a stone-and-plank swamp camp kitchen whose whole outer edge is
        /// one closed conveyor-belt loop (38 one-cell belt counters, ids s43_belt_00..37, clockwise seen from above).
        /// Chefs work inside the loop and reach the belt from the inside. A mossy stone spine (x = 0, north half)
        /// splits the kitchen into a west camp (crates, plates, serving pass, plate return) and an east camp
        /// (chopping boards, trash, extinguisher); the two shared pan stoves sit in the spine and the only footpath
        /// between the halves is the south passage past the sink. The north belt therefore carries raw ingredients
        /// west → east to the boards, and the east/south belt brings chopped food back east → west to the plates.
        /// Menu: cheeseburger / cheese-lettuce burger. Rest pose = static floor (the belt cells are stations).
        /// </summary>
        private static KitchenCourseSpec Story43()
        {
            var stations = new List<CourseStationSpec>(Story43Geometry.BeltCount + 24);

            // Outer conveyor loop (index order = flow order).
            for (int i = 0; i < Story43Geometry.BeltCount; i++)
            {
                Vector2 c = Story43Geometry.BeltCell(i);
                stations.Add(St(Story43Geometry.BeltStationId(i), StationKind.Counter, c.x, c.y, Story43Geometry.BeltYawDeg(i), label: Oc2Loc.T("컨베이어 벨트")));
            }

            stations.AddRange(new[]
            {
                // West camp: serving pass + plate return against the west belt.
                St("s43_serve", StationKind.ServingPass, -4.0f, 1.2f, 90f),
                St("s43_return", StationKind.PlateReturn, -4.0f, -0.4f, 90f),

                // West camp: bun / cheese crates on the north block, beef / lettuce crates + plates on the south block;
                // the plates face the south belt, where the chopped food arrives.
                St("s43_crate_bun", StationKind.Crate, -2.4f, 1.2f, 0f, crate: "burger_bun"),
                St("s43_crate_cheese", StationKind.Crate, -1.6f, 1.2f, 0f, crate: "cheese"),
                St("s43_crate_beef", StationKind.Crate, -2.4f, -0.4f, 0f, crate: "beef"),
                St("s43_crate_lettuce", StationKind.Crate, -1.6f, -0.4f, 0f, crate: "lettuce"),
                St("s43_plate_1", StationKind.Counter, -2.4f, -1.2f, 0f, plate: true),
                St("s43_plate_2", StationKind.Counter, -1.6f, -1.2f, 0f, plate: true),

                // South passage: sink + drainer against the south belt.
                St("s43_drainer", StationKind.Counter, -0.8f, -2.0f, 0f, plate: true, label: Oc2Loc.T("식기 건조대")),
                St("s43_sink", StationKind.Sink, 0.0f, -2.0f, 0f),

                // Spine stoves (usable from both camps).
                St("s43_pan_1", StationKind.StovePan, 0.0f, 1.2f, 0f),
                St("s43_pan_2", StationKind.StovePan, 0.0f, 0.4f, 0f),

                // East camp: boards row; trash, work counter and extinguisher row; a staging counter by the east belt.
                St("s43_board_1", StationKind.ChoppingBoard, 1.6f, 1.2f, 0f),
                St("s43_board_2", StationKind.ChoppingBoard, 2.4f, 1.2f, 0f),
                St("s43_board_3", StationKind.ChoppingBoard, 3.2f, 1.2f, 0f),
                St("s43_trash", StationKind.TrashBin, 1.6f, -0.4f, 0f),
                St("s43_counter_e1", StationKind.Counter, 2.4f, -0.4f, 0f),
                St("s43_extinguisher", StationKind.Counter, 3.2f, -0.4f, 0f, extinguisher: true),
                St("s43_counter_e2", StationKind.Counter, 3.2f, -1.2f, 0f)
            });

            return Course(
                "story-4-3", CourseId43, Oc2Loc.T("늪지 캠프"), KitchenTheme.SwampCamp, 240f, 180, 220, 300, 600, false,
                Story43Geometry.HalfX, Story43Geometry.HalfZ, Story43Geometry.GridStep,
                new Vector3(-3.2f, 0f, 0.4f), new Vector3(2.4f, 0f, 0.4f),
                new[]
                {
                    // Final QA step 3: the plain burger was missing from the 4-3 pool.
                    Recipe("s43_basic_burger", Oc2Loc.T("기본 버거"), 40, 90f, "burger_bun:prepared", "beef:cooked"),
                    Recipe("s43_cheeseburger", Oc2Loc.T("치즈버거"), 50, 95f, "burger_bun:prepared", "beef:cooked", "cheese:chopped"),
                    Recipe("s43_deluxe_burger", Oc2Loc.T("치즈 양상추 버거"), 70, 95f, "burger_bun:prepared", "beef:cooked", "cheese:chopped", "lettuce:chopped")
                },
                stations.ToArray());
        }
    }

    /// <summary>
    /// Pure geometry / timing for Story 4-3 (shared by Story43Rig, Story43Environment and the EditMode tests).
    /// Frame: +X east, +Z north, metres. The floor never moves: the gimmick is the outer conveyor loop whose cells
    /// are stations, so the rest pose is simply the static floor inside the loop minus the stone spine.
    /// Belt index order is flow order: north row west→east (0..12, corners included), east column north→south
    /// (13..18), south row east→west (19..31, corners included), west column south→north (32..37) — clockwise
    /// seen from above. Every <see cref="TickInterval"/> seconds each item advances one cell as a train
    /// (<see cref="ComputeMoves"/>): a run of items moves together, an item only moves into a cell that is empty at
    /// that moment, and nothing is ever overwritten.
    /// </summary>
    public static class Story43Geometry
    {
        public const float HalfX = 5.6f;
        public const float HalfZ = 3.5f;
        public const float GridStep = 0.8f;
        public const float ChefRadius = 0.28f;

        /// <summary>Belt columns sit at x = ±BeltX, belt rows at z = ±BeltZ (station centres).</summary>
        public const float BeltX = 4.8f;
        public const float BeltZ = 2.8f;
        /// <summary>Cells in the north / south rows (corners included).</summary>
        public const int RowCells = 13;
        /// <summary>Cells in the east / west columns (corners excluded).</summary>
        public const int ColumnCells = 6;
        public const int BeltCount = 2 * RowCells + 2 * ColumnCells;

        public const int NorthStart = 0;
        public const int EastStart = RowCells;
        public const int SouthStart = RowCells + ColumnCells;
        public const int WestStart = 2 * RowCells + ColumnCells;

        /// <summary>Floor inside the loop (inner edge of the belt cells).</summary>
        public const float FloorHalfX = BeltX - GridStep * 0.5f;
        public const float FloorHalfZ = BeltZ - GridStep * 0.5f;

        /// <summary>Mossy stone spine wall between the north belt and the spine stoves (visual extents).</summary>
        public const float SpineX = 0f;
        public const float SpineHalfWidth = 0.36f;
        public const float SpineSouthZ = 1.6f;
        public const float SpineNorthZ = FloorHalfZ;

        /// <summary>Seconds between belt advances, and how long an item takes to glide to its next cell.</summary>
        public const float TickInterval = 0.7f;
        public const float SlideSeconds = 0.5f;

        public enum BeltSide { North, East, South, West }

        public static int NextIndex(int i) => (i + 1) % BeltCount;
        public static int PrevIndex(int i) => (i - 1 + BeltCount) % BeltCount;

        public static BeltSide SideOf(int i)
        {
            i = ((i % BeltCount) + BeltCount) % BeltCount;
            if (i < EastStart) return BeltSide.North;
            if (i < SouthStart) return BeltSide.East;
            if (i < WestStart) return BeltSide.South;
            return BeltSide.West;
        }

        /// <summary>XZ centre of belt cell <paramref name="i"/> (index taken modulo <see cref="BeltCount"/>).</summary>
        public static Vector2 BeltCell(int i)
        {
            i = ((i % BeltCount) + BeltCount) % BeltCount;
            switch (SideOf(i))
            {
                case BeltSide.North: return new Vector2(-BeltX + i * GridStep, BeltZ);
                case BeltSide.East: return new Vector2(BeltX, BeltZ - (i - EastStart + 1) * GridStep);
                case BeltSide.South: return new Vector2(BeltX - (i - SouthStart) * GridStep, -BeltZ);
                default: return new Vector2(-BeltX, -BeltZ + (i - WestStart + 1) * GridStep);
            }
        }

        /// <summary>Every belt cell centre in flow order (allocates; for tests / setup).</summary>
        public static Vector2[] BeltOrder()
        {
            var cells = new Vector2[BeltCount];
            for (int i = 0; i < BeltCount; i++) cells[i] = BeltCell(i);
            return cells;
        }

        /// <summary>Unit XZ direction an item on cell <paramref name="i"/> travels next (towards <see cref="NextIndex"/>).</summary>
        public static Vector2 FlowDirection(int i)
        {
            Vector2 d = BeltCell(NextIndex(i)) - BeltCell(i);
            return d.sqrMagnitude > 1e-8f ? d.normalized : Vector2.right;
        }

        /// <summary>Station yaw: north row 180, east column -90, south row 0, west column 90 (faces the kitchen).</summary>
        public static float BeltYawDeg(int i) => SideOf(i) switch
        {
            BeltSide.North => 180f,
            BeltSide.East => -90f,
            BeltSide.South => 0f,
            _ => 90f
        };

        public static string BeltStationId(int i) => "s43_belt_" + i.ToString("00");

        /// <summary>Belt index from a station id ("s43_belt_NN"), or -1.</summary>
        public static int BeltIndexFromId(string id)
        {
            const string prefix = "s43_belt_";
            if (string.IsNullOrEmpty(id) || !id.StartsWith(prefix, System.StringComparison.Ordinal)) return -1;
            return int.TryParse(id.Substring(prefix.Length), out int n) && n >= 0 && n < BeltCount ? n : -1;
        }

        // ------------------------------------------------------------------ belt advance (pure)

        /// <summary>
        /// One belt tick on a closed loop of <c>occupied.Length</c> cells where cell i feeds cell (i + 1) % n.
        /// Writes the indices of the cells whose item advances into <paramref name="movesOut"/> in application order
        /// (head of each run first, so every destination is empty when its move is applied) and returns the count.
        /// Frozen cells (e.g. a burning counter) neither move nor accept. Non-allocating.
        /// An item moves iff every cell ahead of it up to the first empty non-frozen cell is occupied and not frozen.
        /// </summary>
        public static int ComputeMoves(bool[] occupied, bool[] frozen, int[] movesOut)
        {
            if (occupied == null || movesOut == null) return 0;
            int n = occupied.Length;
            int start = -1;
            for (int i = 0; i < n; i++)
            {
                if (!occupied[i] && (frozen == null || !frozen[i])) { start = i; break; }
            }
            if (start < 0) return 0;

            int count = 0;
            bool nextFree = true; // `start` itself is empty and can accept
            for (int k = 1; k < n; k++)
            {
                int i = (start - k + n) % n;
                bool occ = occupied[i];
                bool fr = frozen != null && frozen[i];
                if (occ && !fr && nextFree)
                {
                    if (count < movesOut.Length) movesOut[count++] = i;
                    nextFree = true; // i just emptied
                }
                else
                {
                    nextFree = !occ && !fr;
                }
            }
            return count;
        }

        /// <summary>Allocating convenience for tests: the moves of one tick (no frozen cells).</summary>
        public static int[] Advance(bool[] occupied)
        {
            if (occupied == null) return new int[0];
            var buf = new int[occupied.Length];
            int n = ComputeMoves(occupied, null, buf);
            var moves = new int[n];
            System.Array.Copy(buf, moves, n);
            return moves;
        }

        /// <summary>Applies <paramref name="count"/> moves to a token array (0 = empty) on the same closed loop.</summary>
        public static void ApplyMoves(int[] slots, int[] moves, int count)
        {
            if (slots == null || moves == null) return;
            int n = slots.Length;
            for (int m = 0; m < count && m < moves.Length; m++)
            {
                int from = moves[m];
                int to = (from + 1) % n;
                if (slots[from] == 0 || slots[to] != 0) continue;
                slots[to] = slots[from];
                slots[from] = 0;
            }
        }

        // ------------------------------------------------------------------ timing (pure functions of time)

        /// <summary>Belt ticks completed by time <paramref name="t"/> (first tick at t = TickInterval).</summary>
        public static int TicksCompletedAt(float t) => t <= 0f ? 0 : Mathf.FloorToInt(t / TickInterval + 1e-4f);

        public static float TickTime(int tick) => tick * TickInterval;

        /// <summary>Eased 0..1 glide progress <paramref name="sinceTick"/> seconds after a tick.</summary>
        public static float SlideProgress(float sinceTick)
        {
            float k = Mathf.Clamp01(sinceTick / SlideSeconds);
            return k * k * (3f - 2f * k);
        }

        /// <summary>
        /// Cells travelled by the belt surface at time <paramref name="t"/> (continuous, monotonic): integer k-1 → k
        /// during the glide after tick k, holding still between glides. Drives the chevron decals so they move with the items.
        /// </summary>
        public static float BeltTravel(float t)
        {
            int k = TicksCompletedAt(t);
            if (k == 0) return 0f;
            return (k - 1) + SlideProgress(t - TickTime(k));
        }

        /// <summary>Seconds between belt direction reversals (Final QA step 3: the
        /// reference spec has the S-belt change direction periodically).</summary>
        public const float ReversePeriodSeconds = 30f;

        /// <summary>Belt travel direction at time <paramref name="t"/>: +1 forward,
        /// −1 reversed; flips every <see cref="ReversePeriodSeconds"/>.</summary>
        public static int DirectionAt(float t) =>
            Mathf.FloorToInt(Mathf.Max(0f, t) / ReversePeriodSeconds) % 2 == 0 ? 1 : -1;

        // ------------------------------------------------------------------ floor

        public static bool InSpineWall(float x, float z) =>
            Mathf.Abs(x - SpineX) <= SpineHalfWidth && z >= SpineSouthZ && z <= SpineNorthZ;

        /// <summary>
        /// Chef-centre walkability of the floor (station boxes excluded): the area inside the belt loop minus the
        /// stone spine (inflated by the chef radius). The floor is static, so this is also the live walkability.
        /// </summary>
        public static bool IsWalkableAtRest(float x, float z)
        {
            if (Mathf.Abs(x) > FloorHalfX || Mathf.Abs(z) > FloorHalfZ) return false;
            if (Mathf.Abs(x - SpineX) < SpineHalfWidth + ChefRadius && z > SpineSouthZ - ChefRadius) return false;
            return true;
        }
    }
}
