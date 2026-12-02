using UnityEngine;

namespace Overcooked
{
    public static partial class SwampWorldCourses
    {
        /// <summary>
        /// Story 4-1 "도심 스시 거리" (refs/hires/story-4-1). A two-lane city road with a zebra crosswalk runs
        /// north-south through the middle (|x| &lt; 1.4) and splits the floor in two:
        ///   LEFT  — closed sushi kitchen (x -5.8 .. -2.6): rice pots + extinguisher on the north row, nori/rice crates
        ///           on the west column, two boards + the sink on the east column (facing the road), cucumber crate and
        ///           plates on the south row. The kitchen opens to the south-west corner (ref start frame); the east
        ///           column can also be worked from the curb strip between it and the road.
        ///   RIGHT — service side behind the far curb: counter/plate/trash/fish/shrimp column along the road (worked
        ///           from the service lane behind it or from the curb), serving pass, plate return and two spare
        ///           counters in the shop wall on the east edge. The column stops short of the north edge so the
        ///           service lane is reachable around both of its ends.
        /// Fish/shrimp and the serving pass are on the right, boards/rice/sink on the left, so every dish, every
        /// fish and every dirty plate has to cross the road — on green only (see <see cref="Story41Geometry"/>).
        /// </summary>
        private static KitchenCourseSpec Story41() => Course(
            "story-4-1", CourseId41, Oc2Loc.T("도심 스시 거리"), KitchenTheme.CityRoadSushi, 180f, 140, 180, 240, 620, false,
            Story41Geometry.HalfX, Story41Geometry.HalfZ, Story41Geometry.GridStep,
            new Vector3(-4.6f, 0f, 1.0f), new Vector3(-4.6f, 0f, 0.0f),
            new[]
            {
                Recipe("s41_maki_fish_cucumber", Oc2Loc.T("연어 오이 마키"), 60, 100f, "rice:cooked", "nori:prepared", "cucumber:chopped", "fish:chopped"),
                Recipe("s41_maki_fish", Oc2Loc.T("연어 마키"), 50, 90f, "rice:cooked", "nori:prepared", "fish:chopped"),
                Recipe("s41_sashimi_shrimp", Oc2Loc.T("새우 사시미"), 30, 70f, "shrimp:chopped")
            },
            new[]
            {
                // ---- LEFT kitchen: north row (faces south into the kitchen)
                St("s41_counter_nw", StationKind.Counter, -5.8f, 2.6f, 180f),
                St("s41_counter_n", StationKind.Counter, -5.0f, 2.6f, 180f),
                St("s41_pot_1", StationKind.StovePot, -4.2f, 2.6f, 180f),
                St("s41_pot_2", StationKind.StovePot, -3.4f, 2.6f, 180f),
                St("s41_extinguisher", StationKind.Counter, -2.6f, 2.6f, 180f, extinguisher: true),
                // west column (faces east)
                St("s41_crate_nori", StationKind.Crate, -5.8f, 1.8f, 90f, crate: "nori"),
                St("s41_crate_rice", StationKind.Crate, -5.8f, 1.0f, 90f, crate: "rice"),
                St("s41_counter_w1", StationKind.Counter, -5.8f, 0.2f, 90f),
                St("s41_counter_w2", StationKind.Counter, -5.8f, -0.6f, 90f),
                // east column next to the road (faces west into the kitchen; also usable from the curb strip)
                St("s41_board_1", StationKind.ChoppingBoard, -2.6f, 1.8f, -90f),
                St("s41_board_2", StationKind.ChoppingBoard, -2.6f, 1.0f, -90f),
                St("s41_sink", StationKind.Sink, -2.6f, 0.2f, -90f),
                St("s41_counter_e", StationKind.Counter, -2.6f, -0.6f, -90f),
                // south row (faces north); x = -5.0 / -5.8 left open as the kitchen door
                St("s41_plate_1", StationKind.Counter, -2.6f, -1.4f, 0f, plate: true),
                St("s41_plate_2", StationKind.Counter, -3.4f, -1.4f, 0f, plate: true),
                St("s41_crate_cucumber", StationKind.Crate, -4.2f, -1.4f, 0f, crate: "cucumber"),

                // ---- RIGHT service side: column along the far curb (faces east into the service lane)
                St("s41_counter_r1", StationKind.Counter, 2.6f, 1.8f, 90f),
                St("s41_plate_3", StationKind.Counter, 2.6f, 1.0f, 90f, plate: true),
                St("s41_trash", StationKind.TrashBin, 2.6f, 0.2f, 90f),
                St("s41_crate_fish", StationKind.Crate, 2.6f, -0.6f, 90f, crate: "fish"),
                St("s41_crate_shrimp", StationKind.Crate, 2.6f, -1.4f, 90f, crate: "shrimp"),
                // shop wall on the east edge (faces west)
                St("s41_serving", StationKind.ServingPass, 5.8f, 1.8f, -90f),
                St("s41_return", StationKind.PlateReturn, 5.8f, 1.0f, -90f),
                St("s41_counter_r2", StationKind.Counter, 5.8f, 0.2f, -90f),
                St("s41_counter_r3", StationKind.Counter, 5.8f, -0.6f, -90f)
            });
    }

    /// <summary>
    /// Pure geometry / timing for Story 4-1 (shared by Story41Rig, Story41Environment and the EditMode tests).
    /// Traffic-light cycle (16 s, starts at t = 0 in the rest pose):
    ///   WALK    0.0 – 9.5 s  pedestrian green, the whole road is floor
    ///   WARNING 9.5 – 11 s   blinking amber, road still walkable
    ///   CARS    11 – 16 s    red: two cars per lane drive through (south- and northbound). Since
    ///                         Final QA step 3 the road no longer closes: the rig collides chefs
    ///                         per-car instead (knock to the nearer curb + held item dropped);
    ///                         IsWalkable(roadOpen: false) remains for tests of the closed band.
    /// Every car is out of the play band before the light turns green again (≈1 s all-red buffer).
    /// </summary>
    public static class Story41Geometry
    {
        public enum TrafficPhase { Walk = 0, Warning = 1, Cars = 2 }

        public const float HalfX = 6.2f;
        public const float HalfZ = 3.4f;
        public const float GridStep = 0.8f;
        public const float ChefRadius = 0.28f;

        /// <summary>Painted asphalt half width (curb line).</summary>
        public const float RoadHalfWidth = 1.4f;
        /// <summary>While cars run, chef centres must stay at |x| &gt;= this (body stays clear of the car lanes).</summary>
        public const float ClosedHalfWidth = 1.5f;
        /// <summary>|x| a chef standing on the closed road is shoved to (curb strip, always clear of stations).</summary>
        public const float CurbShoveX = 1.62f;
        /// <summary>|x| a loose floor item lying on the closed road is nudged to.</summary>
        public const float ItemShoveX = 1.72f;
        /// <summary>|x| of the station columns that face the road on both sides (curb strip lies between).</summary>
        public const float RoadsideColumnX = 2.6f;

        /// <summary>Zebra crosswalk z range (decoration only — cars ignore it, like the reference).</summary>
        public const float CrosswalkMinZ = 0.55f;
        public const float CrosswalkMaxZ = 1.65f;

        public const float CycleSeconds = 16f;
        public const float WarningStart = 9.5f;
        public const float CarsStart = 11f;
        public const float BlinkPeriod = 0.5f;

        public const float LaneX = 0.7f;
        public const float CarSpeed = 8f;
        public const float CarSpawnNorthZ = 12f;
        public const float CarSpawnSouthZ = -8f;
        public const float CarHalfLength = 0.74f;
        public const float CarHalfWidth = 0.37f;
        public const float WheelRadius = 0.16f;
        public const int LaneCount = 2;
        public const int CarsPerLane = 2;

        /// <summary>Signal poles stand on the curbs just beyond the north edge of the floor (never on walkable cells).</summary>
        public static readonly Vector3 SignalPoleWest = new Vector3(-1.75f, 0f, HalfZ + 0.25f);
        public static readonly Vector3 SignalPoleEast = new Vector3(1.75f, 0f, HalfZ + 0.25f);
        /// <summary>Low status bollards beyond the south edge (repeat the light colour near the bottom of the screen).</summary>
        public static readonly Vector3 BollardWest = new Vector3(-1.75f, 0f, -HalfZ - 0.46f);
        public static readonly Vector3 BollardEast = new Vector3(1.75f, 0f, -HalfZ - 0.46f);

        public static float CarTravelSeconds => (CarSpawnNorthZ - CarSpawnSouthZ) / CarSpeed;

        public static float CycleTime(float t) => Mathf.Repeat(t, CycleSeconds);

        public static TrafficPhase PhaseAt(float t)
        {
            float u = CycleTime(t);
            if (u < WarningStart) return TrafficPhase.Walk;
            if (u < CarsStart) return TrafficPhase.Warning;
            return TrafficPhase.Cars;
        }

        public static bool IsRoadOpen(float t) => PhaseAt(t) != TrafficPhase.Cars;

        /// <summary>Seconds until the road next closes (0 while cars are running).</summary>
        public static float SecondsUntilCars(float t)
        {
            float u = CycleTime(t);
            return u >= CarsStart ? 0f : CarsStart - u;
        }

        /// <summary>Seconds until the road opens again (0 while it is open).</summary>
        public static float SecondsUntilWalk(float t)
        {
            float u = CycleTime(t);
            return u >= CarsStart ? CycleSeconds - u : 0f;
        }

        /// <summary>Lamp blink for the warning phase (on during the first half of every <see cref="BlinkPeriod"/>).</summary>
        public static bool WarningBlinkOn(float t)
        {
            float u = CycleTime(t);
            if (u < WarningStart || u >= CarsStart) return false;
            return Mathf.Repeat(u - WarningStart, BlinkPeriod) < BlinkPeriod * 0.5f;
        }

        // ------------------------------------------------------------------ cars

        /// <summary>Lane 0 = west lane, southbound (-Z). Lane 1 = east lane, northbound (+Z).</summary>
        public static float LaneCenterX(int lane) => lane == 0 ? -LaneX : LaneX;

        public static float LaneDirection(int lane) => lane == 0 ? -1f : 1f;

        /// <summary>Cycle time (s) at which car <paramref name="car"/> of <paramref name="lane"/> leaves its spawn point.</summary>
        public static float CarDeparture(int lane, int car) => CarsStart + (car == 0 ? 0f : 2.0f) + (lane == 1 ? 0.4f : 0f);

        /// <summary>Metres car has driven since departure, or -1 when it is not on the road this cycle.</summary>
        public static float CarTravelled(float t, int lane, int car)
        {
            float s = CycleTime(t) - CarDeparture(lane, car);
            if (s < 0f || s > CarTravelSeconds) return -1f;
            return s * CarSpeed;
        }

        public static bool TryCarZ(float t, int lane, int car, out float z)
        {
            float d = CarTravelled(t, lane, car);
            if (d < 0f)
            {
                z = lane == 0 ? CarSpawnNorthZ : CarSpawnSouthZ;
                return false;
            }
            z = lane == 0 ? CarSpawnNorthZ - d : CarSpawnSouthZ + d;
            return true;
        }

        /// <summary>Z of the first car of <paramref name="lane"/> (or of car <paramref name="car"/>); NaN while it is not driving.</summary>
        public static float CarZ(float t, int lane, int car = 0) => TryCarZ(t, lane, car, out float z) ? z : float.NaN;

        /// <summary>True when any part of a car body at <paramref name="z"/> overlaps the play floor.</summary>
        public static bool IsCarInPlayBand(float z) => Mathf.Abs(z) < HalfZ + CarHalfLength;

        /// <summary>True when any car is driving over the play floor at time <paramref name="t"/>.</summary>
        public static bool AnyCarInPlayBand(float t)
        {
            for (int lane = 0; lane < LaneCount; lane++)
            for (int car = 0; car < CarsPerLane; car++)
            {
                if (TryCarZ(t, lane, car, out float z) && IsCarInPlayBand(z)) return true;
            }
            return false;
        }

        // ------------------------------------------------------------------ floor

        public static bool IsOnClosedRoad(float x) => Mathf.Abs(x) < ClosedHalfWidth;

        public static bool IsWalkable(float x, float z, bool roadOpen)
        {
            if (Mathf.Abs(x) > HalfX - 0.15f || Mathf.Abs(z) > HalfZ - 0.15f) return false;
            if (!roadOpen && IsOnClosedRoad(x)) return false;
            return true;
        }

        public static bool IsWalkableAtTime(float x, float z, float t) => IsWalkable(x, z, IsRoadOpen(t));

        /// <summary>Rest pose = WALK (t = 0): the whole floor including the road is walkable.</summary>
        public static bool IsWalkableAtRest(float x, float z) => IsWalkable(x, z, true);

        /// <summary>Where a chef standing at (x, z) on the closed road is shoved: the nearer curb, same z (clamped to the floor).</summary>
        public static Vector3 ShoveTarget(Vector3 p)
        {
            float zLimit = HalfZ - ChefRadius;
            return new Vector3(p.x < 0f ? -CurbShoveX : CurbShoveX, p.y, Mathf.Clamp(p.z, -zLimit, zLimit));
        }

        /// <summary>Where a loose floor item on the closed road is nudged: the nearer curb strip, same z (clamped to the floor).</summary>
        public static Vector3 ItemShoveTarget(Vector3 p)
        {
            float zLimit = HalfZ - 0.2f;
            return new Vector3(p.x < 0f ? -ItemShoveX : ItemShoveX, p.y, Mathf.Clamp(p.z, -zLimit, zLimit));
        }
    }
}
