using UnityEngine;

namespace Overcooked
{
    public static partial class SwampWorldCourses
    {
        /// <summary>
        /// Story 4-5 "스시 레스토랑" (refs/hires/story-4-5). Indoor sushi restaurant kitchen:
        ///   * a walkable ring corridor runs around the room between the wall counters and a sunken centre;
        ///   * the centre holds two decorative tiled water tanks (north-west and south-east) and, between them,
        ///     a CROSS-SHAPED MOVING PLATFORM (stations "s45_x_*" ride on it) that slides between a west and an
        ///     east dock when a chef steps on its red (→ west) or green (→ east) floor button
        ///     (see <see cref="Story45Geometry"/>);
        ///   * the vertical arm always links the north and south corridors, the horizontal arm reaches the west
        ///     corridor in the west dock and the east corridor in the east dock, so the platform only ever adds
        ///     shortcuts — nobody is stranded.
        /// Wall stations follow the reference frames: serving pass in the north-west corner, nori crate / plates
        /// on the north wall, rice crate + plate return in the north-east, the two rice pots and the sink on the
        /// east wall, cucumber / board / fish island on the south wall, plates + board + trash on the west wall.
        /// The platform carries a chopping board and three counters (two short counter rows like the refs).
        /// Coordinates are given in the rest pose (platform at the west dock).
        /// </summary>
        private static KitchenCourseSpec Story45() => Course(
            "story-4-5", CourseId45, Oc2Loc.T("스시 레스토랑"), KitchenTheme.SushiCross, 240f, 200, 260, 360, 650, false,
            Story45Geometry.HalfX, Story45Geometry.HalfZ, Story45Geometry.GridStep,
            new Vector3(0f, 0f, 2.3f), new Vector3(-2.4f, 0f, 0f),
            new[]
            {
                Recipe("s45_maki_fish", Oc2Loc.T("연어 마키"), 50, 95f, "rice:cooked", "nori:prepared", "fish:chopped"),
                // Final QA step 3: the cucumber-only maki was missing from the 4-5 pool.
                Recipe("s45_maki_cucumber", Oc2Loc.T("오이 마키"), 50, 95f, "rice:cooked", "nori:prepared", "cucumber:chopped"),
                Recipe("s45_maki_fish_cucumber", Oc2Loc.T("연어 오이 마키"), 70, 95f, "rice:cooked", "nori:prepared", "cucumber:chopped", "fish:chopped"),
                Recipe("s45_sashimi_fish", Oc2Loc.T("생선 사시미"), 30, 95f, "fish:chopped")
            },
            new[]
            {
                // ---- north wall (faces south)
                St("s45_serving", StationKind.ServingPass, -4.0f, 3.2f, 180f),
                St("s45_counter_n1", StationKind.Counter, -3.2f, 3.2f, 180f),
                St("s45_crate_nori", StationKind.Crate, -0.8f, 3.2f, 180f, crate: "nori"),
                St("s45_counter_n2", StationKind.Counter, 0.0f, 3.2f, 180f),
                St("s45_plate_n", StationKind.Counter, 0.8f, 3.2f, 180f, plate: true),
                St("s45_crate_rice", StationKind.Crate, 2.4f, 3.2f, 180f, crate: "rice"),
                St("s45_counter_n3", StationKind.Counter, 3.2f, 3.2f, 180f),
                St("s45_return", StationKind.PlateReturn, 4.0f, 3.2f, 180f),

                // ---- east wall (faces west): rice pots, extinguisher, sink
                St("s45_pot_1", StationKind.StovePot, 5.2f, 2.4f, -90f),
                St("s45_pot_2", StationKind.StovePot, 5.2f, 1.6f, -90f),
                St("s45_extinguisher", StationKind.Counter, 5.2f, 0.8f, -90f, extinguisher: true),
                St("s45_counter_e1", StationKind.Counter, 5.2f, 0.0f, -90f),
                St("s45_sink", StationKind.Sink, 5.2f, -0.8f, -90f),
                St("s45_counter_e2", StationKind.Counter, 5.2f, -1.6f, -90f),
                St("s45_plate_e", StationKind.Counter, 5.2f, -2.4f, -90f, plate: true),

                // ---- south wall island (faces north): cucumber / board / fish
                St("s45_crate_cucumber", StationKind.Crate, -0.8f, -3.2f, 0f, crate: "cucumber"),
                St("s45_board_s", StationKind.ChoppingBoard, 0.0f, -3.2f, 0f),
                St("s45_crate_fish", StationKind.Crate, 0.8f, -3.2f, 0f, crate: "fish"),

                // ---- west wall (faces east)
                St("s45_counter_w1", StationKind.Counter, -5.2f, 2.4f, 90f),
                St("s45_plate_w", StationKind.Counter, -5.2f, 1.6f, 90f, plate: true),
                St("s45_counter_w2", StationKind.Counter, -5.2f, 0.8f, 90f),
                St("s45_board_w", StationKind.ChoppingBoard, -5.2f, 0.0f, 90f),
                St("s45_counter_w3", StationKind.Counter, -5.2f, -0.8f, 90f),
                St("s45_trash", StationKind.TrashBin, -5.2f, -1.6f, 90f),

                // ---- cross platform (rest pose = west dock). West counter row faces north onto the lane,
                //      east counter row faces south onto the lane; the walk lanes stay free.
                St("s45_x_counter_w", StationKind.Counter, -3.2f, -0.8f, 0f),
                St("s45_x_board", StationKind.ChoppingBoard, -2.4f, -0.8f, 0f),
                St("s45_x_counter_e1", StationKind.Counter, 0.8f, 0.8f, 180f),
                St("s45_x_counter_e2", StationKind.Counter, 1.6f, 0.8f, 180f)
            });
    }

    /// <summary>
    /// Pure geometry / timing for Story 4-5 (shared by Story45Rig, Story45Environment and the EditMode tests).
    ///
    /// Floor plan (+X east, +Z north, metres):
    ///   room |x| ≤ 5.6, |z| ≤ 3.6; the four 0.8 m corner squares hold planters/braziers (not floor).
    ///   PIT |x| &lt; 3.6, |z| &lt; 1.8 is not floor, except two corridor bulges that stay floor:
    ///   NE bulge x ≥ 1.2, z ≥ 1.2 and SW bulge x ≤ -1.2, z ≤ -1.2.
    ///   TANKS (decorative water, never floor, never swept by the platform): NW x∈[-3.6,-1.2] z∈[0.4,1.8],
    ///   SE x∈[1.2,3.6] z∈[-1.8,-0.4]. Everything else in the pit is the gutter the platform slides in.
    ///
    /// CROSS PLATFORM (local x = world x − platformX, z = world z):
    ///   vertical arm |x| ≤ 0.4, |z| ≤ 1.8 (always touches the north and south corridors);
    ///   horizontal lane |x| ≤ 2.8, |z| ≤ 0.4; west counter row x∈[-2.8,-0.4] z∈[-1.2,-0.4] whose inner cell
    ///   (-0.8,-0.8) is the RED button; east counter row x∈[0.4,2.8] z∈[0.4,1.2] whose inner cell (0.8,0.8)
    ///   is the GREEN button. The other row cells carry the "s45_x_*" stations.
    ///   West dock x = -0.8 (lane meets the west corridor), east dock x = +0.8 (lane meets the east corridor).
    ///   REST POSE = west dock. A press slides the whole cross to the button's dock in 2 s (smoothstep;
    ///   a reversal mid-way takes time proportional to the remaining distance).
    ///
    /// Walkability is for chef centres: a point is walkable when the 0.12 m square around it lies on solid
    /// floor (fixed floor or the walkable deck), so chefs never hang far over water, and deck/floor joints are
    /// seamless.
    /// </summary>
    public static class Story45Geometry
    {
        public enum Dock { West = 0, East = 1 }

        public const float HalfX = 5.6f;
        public const float HalfZ = 3.6f;
        public const float GridStep = 0.8f;

        public const float PitHalfX = 3.6f;
        public const float PitHalfZ = 1.8f;
        /// <summary>Bulge corner: NE bulge x ≥ 1.2 &amp; z ≥ 1.2, SW bulge x ≤ -1.2 &amp; z ≤ -1.2 (both inside the pit rectangle).</summary>
        public const float BulgeCorner = 1.2f;
        public const float CornerX = 4.8f;
        public const float CornerZ = 2.8f;

        /// <summary>Half width (x) of the vertical arm.</summary>
        public const float ArmHalfWidth = 0.4f;
        /// <summary>Half height (z) of the horizontal lane.</summary>
        public const float LaneHalfWidth = 0.4f;
        /// <summary>Half length (x) of the horizontal lane / counter rows.</summary>
        public const float ArmHalfLength = 2.8f;
        public const float RowInner = 0.4f;
        public const float RowOuter = 1.2f;

        public const float WestDockX = -0.8f;
        public const float EastDockX = 0.8f;
        public const float RestX = WestDockX;
        public const Dock RestDock = Dock.West;
        public const float TravelDistance = 1.6f;
        public const float TravelSeconds = 2.0f;
        public const float MinTravelSeconds = 0.35f;

        /// <summary>Chef centres keep this distance from water / gutter edges.</summary>
        public const float EdgeInset = 0.12f;
        public const float ChefRadius = 0.28f;
        public const float ButtonRadius = 0.30f;
        public const string PlatformPrefix = "s45_x_";

        public static readonly Vector3 RedButtonLocal = new Vector3(-0.8f, 0f, -0.8f);
        public static readonly Vector3 GreenButtonLocal = new Vector3(0.8f, 0f, 0.8f);

        /// <summary>Tanks as (minX, minZ, maxX, maxZ) world rectangles.</summary>
        public static readonly Vector4 TankNorthWest = new Vector4(-3.6f, 0.4f, -1.2f, 1.8f);
        public static readonly Vector4 TankSouthEast = new Vector4(1.2f, -1.8f, 3.6f, -0.4f);

        private const float Tol = 0.002f;

        // ------------------------------------------------------------------ timing / pose

        public static float DockX(Dock dock) => dock == Dock.West ? WestDockX : EastDockX;

        /// <summary>Seconds to slide from <paramref name="fromX"/> to <paramref name="toX"/> (0 when already there).</summary>
        public static float TravelDuration(float fromX, float toX)
        {
            float d = Mathf.Abs(toX - fromX);
            if (d < 1e-4f) return 0f;
            return Mathf.Max(MinTravelSeconds, TravelSeconds * d / TravelDistance);
        }

        public static float Progress(float elapsed, float duration) => duration <= 0f ? 1f : Mathf.Clamp01(elapsed / duration);

        /// <summary>Platform centre x for a move (smoothstep in <paramref name="progress01"/>, clamped).</summary>
        public static float PlatformX(float fromX, float toX, float progress01) => Mathf.SmoothStep(fromX, toX, Mathf.Clamp01(progress01));

        /// <summary>Platform centre x <paramref name="elapsed"/> seconds into a move.</summary>
        public static float PlatformXAt(float fromX, float toX, float elapsed) =>
            PlatformX(fromX, toX, Progress(elapsed, TravelDuration(fromX, toX)));

        /// <summary>World position of a button for a platform centre x.</summary>
        public static Vector3 ButtonWorld(bool red, float platformX)
        {
            var local = red ? RedButtonLocal : GreenButtonLocal;
            return new Vector3(platformX + local.x, 0f, local.z);
        }

        /// <summary>Dock the button sends the platform to: red → west, green → east.</summary>
        public static Dock ButtonDock(bool red) => red ? Dock.West : Dock.East;

        public static bool IsOnButton(float x, float z, float platformX, bool red)
        {
            var b = ButtonWorld(red, platformX);
            float dx = x - b.x;
            float dz = z - b.z;
            return dx * dx + dz * dz <= ButtonRadius * ButtonRadius;
        }

        /// <summary>True when the horizontal lane's west end meets the west corridor.</summary>
        public static bool LaneMeetsWest(float platformX) => platformX - ArmHalfLength <= -PitHalfX + 0.01f;

        /// <summary>True when the horizontal lane's east end meets the east corridor.</summary>
        public static bool LaneMeetsEast(float platformX) => platformX + ArmHalfLength >= PitHalfX - 0.01f;

        // ------------------------------------------------------------------ static floor

        public static bool InCorner(float x, float z) => Mathf.Abs(x) >= CornerX && Mathf.Abs(z) >= CornerZ;

        public static bool InBulge(float x, float z) =>
            (x >= BulgeCorner && z >= BulgeCorner) || (x <= -BulgeCorner && z <= -BulgeCorner);

        /// <summary>Inside the sunken centre (tanks + gutter), i.e. not fixed floor.</summary>
        public static bool InHole(float x, float z) =>
            Mathf.Abs(x) < PitHalfX && Mathf.Abs(z) < PitHalfZ && !InBulge(x, z);

        public static bool InTank(float x, float z) => InRect(TankNorthWest, x, z) || InRect(TankSouthEast, x, z);

        private static bool InRect(Vector4 r, float x, float z) => x >= r.x && x <= r.z && z >= r.y && z <= r.w;

        // ------------------------------------------------------------------ cross platform

        /// <summary>Whole cross footprint in platform-local coordinates (arms + both counter rows).</summary>
        public static bool CrossFootprint(float localX, float z)
        {
            float ax = Mathf.Abs(localX);
            float az = Mathf.Abs(z);
            if (ax <= ArmHalfWidth + Tol && az <= PitHalfZ + Tol) return true;
            if (ax <= ArmHalfLength + Tol && az <= LaneHalfWidth + Tol) return true;
            if (localX >= -ArmHalfLength - Tol && localX <= -RowInner + Tol && z >= -RowOuter - Tol && z <= -RowInner + Tol) return true;
            if (localX >= RowInner - Tol && localX <= ArmHalfLength + Tol && z >= RowInner - Tol && z <= RowOuter + Tol) return true;
            return false;
        }

        /// <summary>Walkable part of the deck (arms + the two button cells; station cells excluded).</summary>
        public static bool DeckFloor(float localX, float z)
        {
            float ax = Mathf.Abs(localX);
            float az = Mathf.Abs(z);
            if (ax <= ArmHalfWidth + Tol && az <= PitHalfZ + Tol) return true;
            if (ax <= ArmHalfLength + Tol && az <= LaneHalfWidth + Tol) return true;
            if (localX >= -RowOuter - Tol && localX <= -RowInner + Tol && z >= -RowOuter - Tol && z <= -RowInner + Tol) return true;
            if (localX >= RowInner - Tol && localX <= RowOuter + Tol && z >= RowInner - Tol && z <= RowOuter + Tol) return true;
            return false;
        }

        /// <summary>Solid ground under a single point (fixed floor or walkable deck).</summary>
        public static bool IsSolid(float x, float z, float platformX)
        {
            if (Mathf.Abs(x) > HalfX || Mathf.Abs(z) > HalfZ) return false;
            if (InCorner(x, z)) return false;
            if (!InHole(x, z)) return true;
            return DeckFloor(x - platformX, z);
        }

        /// <summary>Chef-centre walkability for a platform centre x (0.12 m inset square must be solid).</summary>
        public static bool IsWalkable(float x, float z, float platformX)
        {
            if (Mathf.Abs(x) > HalfX - ChefRadius + 1e-3f || Mathf.Abs(z) > HalfZ - ChefRadius + 1e-3f) return false;
            const float e = EdgeInset;
            return IsSolid(x, z, platformX)
                && IsSolid(x - e, z, platformX) && IsSolid(x + e, z, platformX)
                && IsSolid(x, z - e, platformX) && IsSolid(x, z + e, platformX)
                && IsSolid(x - e, z - e, platformX) && IsSolid(x + e, z - e, platformX)
                && IsSolid(x - e, z + e, platformX) && IsSolid(x + e, z + e, platformX);
        }

        /// <summary>Rest pose = platform docked west.</summary>
        public static bool IsWalkableAtRest(float x, float z) => IsWalkable(x, z, RestX);

        /// <summary>True when a point stands on the moving cross (inside the pit, on its footprint).</summary>
        public static bool IsRiding(float x, float z, float platformX) => InHole(x, z) && CrossFootprint(x - platformX, z);
    }
}
