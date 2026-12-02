using UnityEngine;

namespace Overcooked
{
    public static partial class SwampWorldCourses
    {
        /// <summary>
        /// Story 4-2 "늪지 뗏목" (refs/hires/story-4-2): two log rafts on swamp water that repeatedly JOIN and SPLIT,
        /// plus a portal pad on each raft. Station positions are given in the MERGED rest pose (seam at z = 0);
        /// Story42Rig parents "s42_a_*" to the north raft A pivot and "s42_b_*" to the south raft B pivot and opens the
        /// rafts to the apart pose the stage starts in.
        /// Work split (as in the refs): raft A = lettuce/tomato crates, a board, both fryers, plates, extinguisher;
        /// raft B = chicken/potato crates, two boards, plates, the 2-cell serving hatch and the plate return.
        /// The seam rows are staggered counter walls (A's on the east half, B's on the west half) with a two-cell
        /// corridor in the middle: while merged chefs can walk across it or hand food over the seam counters, while
        /// apart only the portal pads (A west, B east — each in front of the other raft's wall) or a throw get across.
        /// </summary>
        private static KitchenCourseSpec Story42()
        {
            const float n = Story42Geometry.NorthRowZ;     //  2.8  raft A outer (north) row
            const float an = 2.0f, am = 1.2f;
            const float aSeam = Story42Geometry.SeamRowZ;  //  0.4  raft A seam row
            const float bSeam = -Story42Geometry.SeamRowZ; // -0.4  raft B seam row
            const float bm = -1.2f, bs = -2.0f;
            const float s = -Story42Geometry.NorthRowZ;    // -2.8  raft B outer (south) row

            return Course(
                "story-4-2", CourseId42, Oc2Loc.T("늪지 뗏목"), KitchenTheme.SwampRafts, 240f, 240, 300, 400, 790, autoClean: true,
                halfX: Story42Geometry.HalfX, halfZ: Story42Geometry.HalfZ, gridStep: Story42Geometry.GridStep,
                chef1Spawn: new Vector3(-1.2f, 0f, 1.6f),   // raft A (rest-pose coordinates; the rig shifts it with the raft)
                chef2Spawn: new Vector3(0.4f, 0f, -1.6f),   // raft B
                recipes: new[]
                {
                    Recipe("s42_chicken_chips", Oc2Loc.T("치킨 앤 칩스"), 50, 95f, "chicken:cooked", "potato:cooked"),
                    Recipe("s42_chips", Oc2Loc.T("감자튀김"), 30, 85f, "potato:cooked"),
                    Recipe("s42_salad", Oc2Loc.T("토마토 샐러드"), 30, 85f, "lettuce:chopped", "tomato:chopped")
                },
                stations: new[]
                {
                    // ---------------- raft A (north): fryers, salad crates, plates
                    St("s42_a_trash", StationKind.TrashBin, -3.6f, n, 180f),
                    St("s42_a_plates1", StationKind.Counter, -2.8f, n, 180f, plate: true),
                    St("s42_a_plates2", StationKind.Counter, -2.0f, n, 180f, plate: true),
                    St("s42_a_counter_n1", StationKind.Counter, -1.2f, n, 180f),
                    St("s42_a_fryer1", StationKind.Fryer, -0.4f, n, 180f),
                    St("s42_a_counter_n2", StationKind.Counter, 0.4f, n, 180f),
                    St("s42_a_fryer2", StationKind.Fryer, 1.2f, n, 180f),
                    St("s42_a_board", StationKind.ChoppingBoard, 2.0f, n, 180f),
                    St("s42_a_extinguisher", StationKind.Counter, 2.8f, n, 180f, extinguisher: true),
                    St("s42_a_counter_ne", StationKind.Counter, 3.6f, n, 180f),
                    St("s42_a_crate_lettuce", StationKind.Crate, -3.6f, an, 90f, crate: "lettuce"),
                    St("s42_a_crate_tomato", StationKind.Crate, -3.6f, am, 90f, crate: "tomato"),
                    St("s42_a_counter_sw", StationKind.Counter, -3.6f, aSeam, 90f),
                    St("s42_a_counter_e1", StationKind.Counter, 3.6f, an, -90f),
                    St("s42_a_counter_e2", StationKind.Counter, 3.6f, am, -90f),
                    // seam counters on A's south edge: B can reach them over the seam while merged (or throw onto them)
                    St("s42_a_seam1", StationKind.Counter, 1.2f, aSeam, 0f),
                    St("s42_a_seam2", StationKind.Counter, 2.0f, aSeam, 0f),
                    St("s42_a_seam3", StationKind.Counter, 2.8f, aSeam, 0f),
                    St("s42_a_seam4", StationKind.Counter, 3.6f, aSeam, 0f),

                    // ---------------- raft B (south): fry crates, boards, serving hatch, plate return
                    St("s42_b_seam1", StationKind.Counter, -3.6f, bSeam, 180f),
                    St("s42_b_seam2", StationKind.Counter, -2.8f, bSeam, 180f),
                    St("s42_b_seam3", StationKind.Counter, -2.0f, bSeam, 180f),
                    St("s42_b_seam4", StationKind.Counter, -1.2f, bSeam, 180f),
                    St("s42_b_return", StationKind.PlateReturn, 3.6f, bSeam, -90f),
                    St("s42_b_counter_w1", StationKind.Counter, -3.6f, bm, 90f),
                    St("s42_b_counter_w2", StationKind.Counter, -3.6f, bs, 90f),
                    St("s42_b_crate_chicken", StationKind.Crate, 3.6f, bm, -90f, crate: "chicken"),
                    St("s42_b_crate_potato", StationKind.Crate, 3.6f, bs, -90f, crate: "potato"),
                    St("s42_b_trash", StationKind.TrashBin, -3.6f, s, 0f),
                    St("s42_b_plates1", StationKind.Counter, -2.8f, s, 0f, plate: true),
                    St("s42_b_board1", StationKind.ChoppingBoard, -2.0f, s, 0f),
                    St("s42_b_counter_s1", StationKind.Counter, -1.2f, s, 0f),
                    St("s42_b_board2", StationKind.ChoppingBoard, -0.4f, s, 0f),
                    St("s42_b_plates2", StationKind.Counter, 0.4f, s, 0f, plate: true),
                    St("s42_b_serving_w", StationKind.ServingPass, 1.2f, s, 0f),
                    St("s42_b_serving_e", StationKind.ServingPass, 2.0f, s, 0f),
                    St("s42_b_counter_s2", StationKind.Counter, 2.8f, s, 0f),
                    St("s42_b_counter_se", StationKind.Counter, 3.6f, s, 0f)
                });
        }
    }

    /// <summary>Which phase of the join/split cycle the two rafts are in.</summary>
    public enum Story42RaftPhase
    {
        Apart = 0,
        Joining = 1,
        Merged = 2,
        Splitting = 3
    }

    /// <summary>
    /// Pure geometry / timing for Story 4-2 (shared by Story42Rig and the tests).
    /// Frame: +X east, +Z north. Raft A (north) and raft B (south) share a seam on z = 0 when MERGED.
    /// Separation s(t) &gt;= 0 moves raft A by +s and raft B by -s along Z (gap between decks = 2s).
    /// Cycle (period 26 s, t = 0 is the round start): apart 0-8 s, join 8-11 s, merged 11-21 s, split 21-24 s, apart 24-26 s.
    /// The documented REST pose (IsWalkableAtRest) is MERGED (s = 0): one connected floor.
    /// Raft-local coordinates below are the merged world coordinates.
    /// </summary>
    public static class Story42Geometry
    {
        // ---------------------------------------------------------------- course frame
        public const float HalfX = 5.4f;
        public const float HalfZ = 3.9f;
        public const float GridStep = 0.8f;
        public const float ChefRadius = 0.28f;
        /// <summary>Raft A outer (north) station row; raft B's outer (south) row is the mirror (-2.8).</summary>
        public const float NorthRowZ = 2.8f;
        /// <summary>Raft A seam row (z = +0.4); raft B's seam row is -0.4.</summary>
        public const float SeamRowZ = 0.4f;

        // ---------------------------------------------------------------- deck extents (raft-local)
        /// <summary>Walkable half width of both decks (the x = ±3.6 columns are station rims).</summary>
        public const float WalkHalfX = 3.2f;
        /// <summary>Walkable depth of each deck measured from the seam (the outer station row is the rim).</summary>
        public const float WalkDepth = 2.4f;
        /// <summary>Walkable floor keeps this far from an OPEN seam edge (grows with s, 0 when merged).</summary>
        public const float SeamInsetMax = 0.25f;
        /// <summary>Physical deck (logs) half width / depth used for visuals and surface parenting.</summary>
        public const float DeckHalfX = 4.15f;
        public const float DeckDepth = 3.3f;

        // ---------------------------------------------------------------- join / split cycle
        public const float ApartSeparation = 0.75f;
        public const float CyclePeriod = 26f;
        public const float JoinStart = 8f;
        public const float JoinDuration = 3f;
        public const float MergedStart = JoinStart + JoinDuration;          // 11
        public const float MergedDuration = 10f;
        public const float SplitStart = MergedStart + MergedDuration;      // 21
        public const float SplitDuration = 3f;
        public const float ApartStart = SplitStart + SplitDuration;        // 24
        /// <summary>A time inside the merged phase (the documented rest pose).</summary>
        public const float RestTime = MergedStart + MergedDuration * 0.5f; // 16
        /// <summary>Seconds before a split during which the seam couplers blink.</summary>
        public const float SplitWarningSeconds = 2f;
        /// <summary>Below this separation the seam counts as closed (chefs may cross it).</summary>
        public const float MergeEpsilon = 0.02f;

        // ---------------------------------------------------------------- portals (raft-local)
        /// <summary>Raft A pad: A's seam row, west half (in front of B's seam wall).</summary>
        public static readonly Vector2 PortalPadLocalA = new Vector2(-2.0f, 0.4f);
        /// <summary>Raft B pad: B's seam row, east half (in front of A's seam wall).</summary>
        public static readonly Vector2 PortalPadLocalB = new Vector2(2.0f, -0.4f);
        /// <summary>Arrival point on raft A (one cell north of its pad, so arrivals do not bounce back).</summary>
        public static readonly Vector2 PortalExitLocalA = new Vector2(-2.0f, 1.2f);
        /// <summary>Arrival point on raft B (one cell south of its pad).</summary>
        public static readonly Vector2 PortalExitLocalB = new Vector2(2.0f, -1.2f);
        /// <summary>A chef centre within this radius of a pad centre stands on the pad.</summary>
        public const float PortalTriggerRadius = 0.3f;
        /// <summary>Seconds a chef must stay on a pad before being sent across (walking over a pad does not teleport).</summary>
        public const float PortalDwellSeconds = 0.25f;
        /// <summary>Per-chef lockout after a teleport.</summary>
        public const float PortalCooldownSeconds = 1.5f;
        /// <summary>Tick period of the raft-B L-belt advance (Final QA step 3).</summary>
        public const float BeltTickSeconds = 0.9f;

        public const int RaftA = 0;
        public const int RaftB = 1;

        // ---------------------------------------------------------------- timing

        /// <summary>Separation s(t) of each raft from the seam (A at +s, B at -s).</summary>
        public static float SeparationAt(float t)
        {
            float u = Mathf.Repeat(t, CyclePeriod);
            if (u < JoinStart) return ApartSeparation;
            if (u < MergedStart) return Mathf.SmoothStep(ApartSeparation, 0f, (u - JoinStart) / JoinDuration);
            if (u < SplitStart) return 0f;
            if (u < ApartStart) return Mathf.SmoothStep(0f, ApartSeparation, (u - SplitStart) / SplitDuration);
            return ApartSeparation;
        }

        public static Story42RaftPhase PhaseAt(float t)
        {
            float u = Mathf.Repeat(t, CyclePeriod);
            if (u < JoinStart) return Story42RaftPhase.Apart;
            if (u < MergedStart) return Story42RaftPhase.Joining;
            if (u < SplitStart) return Story42RaftPhase.Merged;
            if (u < ApartStart) return Story42RaftPhase.Splitting;
            return Story42RaftPhase.Apart;
        }

        /// <summary>True during the last <see cref="SplitWarningSeconds"/> of the merged phase.</summary>
        public static bool IsSplitWarning(float t)
        {
            float u = Mathf.Repeat(t, CyclePeriod);
            return u >= SplitStart - SplitWarningSeconds && u < SplitStart;
        }

        /// <summary>Blink state of the seam coupler lamps during the split warning (4 Hz).</summary>
        public static bool WarningBlinkOn(float t) => IsSplitWarning(t) && Mathf.Repeat(t, 0.25f) < 0.125f;

        public static bool IsMerged(float separation) => separation <= MergeEpsilon;

        /// <summary>How far walkable floor stays from an open seam edge (0 while merged).</summary>
        public static float SeamInset(float separation) =>
            IsMerged(separation) ? 0f : Mathf.Clamp(separation, 0f, SeamInsetMax);

        public static float RaftOffsetZ(int raft, float separation) => raft == RaftA ? separation : -separation;

        /// <summary>World centre of raft A's deck at time t.</summary>
        public static Vector3 RaftCenterA(float t) => new Vector3(0f, 0f, DeckDepth * 0.5f + SeparationAt(t));

        /// <summary>World centre of raft B's deck at time t.</summary>
        public static Vector3 RaftCenterB(float t) => new Vector3(0f, 0f, -DeckDepth * 0.5f - SeparationAt(t));

        // ---------------------------------------------------------------- walkability

        public static bool IsOnRaftA(float x, float z, float separation)
        {
            float lz = z - separation;
            return Mathf.Abs(x) <= WalkHalfX && lz >= SeamInset(separation) && lz <= WalkDepth;
        }

        public static bool IsOnRaftB(float x, float z, float separation)
        {
            float lz = z + separation;
            return Mathf.Abs(x) <= WalkHalfX && lz <= -SeamInset(separation) && lz >= -WalkDepth;
        }

        /// <summary>While merged the (at most 2·<see cref="MergeEpsilon"/> wide) seam strip is bridged.</summary>
        public static bool IsOnSeamBridge(float x, float z, float separation) =>
            IsMerged(separation) && Mathf.Abs(x) <= WalkHalfX && Mathf.Abs(z) <= separation;

        public static bool IsOnRaft(int raft, float x, float z, float separation) =>
            raft == RaftA ? IsOnRaftA(x, z, separation) : IsOnRaftB(x, z, separation);

        /// <summary>Floor walkability (station boxes ignored) for a given separation.</summary>
        public static bool IsWalkable(float x, float z, float separation) =>
            IsOnRaftA(x, z, separation) || IsOnRaftB(x, z, separation) || IsOnSeamBridge(x, z, separation);

        /// <summary>Rest pose = MERGED (s = 0): both decks form one floor |x| ≤ 3.2, |z| ≤ 2.4.</summary>
        public static bool IsWalkableAtRest(float x, float z) => IsWalkable(x, z, 0f);

        /// <summary>Physical deck footprint (incl. station rims) of raft A / B, used for surface parenting.</summary>
        public static bool IsOnDeckA(float x, float z, float separation)
        {
            float lz = z - separation;
            return Mathf.Abs(x) <= DeckHalfX && lz >= 0f && lz <= DeckDepth;
        }

        public static bool IsOnDeckB(float x, float z, float separation)
        {
            float lz = z + separation;
            return Mathf.Abs(x) <= DeckHalfX && lz < 0f && lz >= -DeckDepth;
        }

        /// <summary>
        /// Raft a point belongs to. The rafts are always symmetric about z = 0, so the raft a chef stands
        /// closer to is simply the sign of z (seam standers go with the nearer raft when splitting).
        /// </summary>
        public static int RaftIndexOf(float z) => z >= 0f ? RaftA : RaftB;

        /// <summary>
        /// Closest walkable point of raft <paramref name="raft"/> to <paramref name="p"/> (y kept), nudged
        /// <see cref="ClampInward"/> inside the edges so float rounding never leaves it just off the deck.
        /// </summary>
        public static Vector3 ClampToRaft(int raft, Vector3 p, float separation)
        {
            float inset = SeamInset(separation) + ClampInward;
            float x = Mathf.Clamp(p.x, -WalkHalfX + ClampInward, WalkHalfX - ClampInward);
            float z = raft == RaftA
                ? Mathf.Clamp(p.z - separation, inset, WalkDepth - ClampInward) + separation
                : Mathf.Clamp(p.z + separation, -WalkDepth + ClampInward, -inset) - separation;
            return new Vector3(x, p.y, z);
        }

        public const float ClampInward = 1e-3f;

        /// <summary>
        /// Where a chef standing at <paramref name="p"/> ends up when the separation changes from
        /// <paramref name="fromSeparation"/> to <paramref name="toSeparation"/>: carried with the raft it stands on
        /// (nearer raft for seam standers) and pushed back onto that raft's walkable floor if the seam edge moved.
        /// </summary>
        public static Vector3 CarryWithRaft(Vector3 p, float fromSeparation, float toSeparation)
        {
            int raft = RaftIndexOf(p.z);
            float ds = toSeparation - fromSeparation;
            p.z += raft == RaftA ? ds : -ds;
            if (IsMerged(toSeparation) ? IsWalkable(p.x, p.z, toSeparation) : IsOnRaft(raft, p.x, p.z, toSeparation)) return p;
            return ClampToRaft(raft, p, toSeparation);
        }

        // ---------------------------------------------------------------- portals

        public static Vector3 PortalPadA(float separation) =>
            new Vector3(PortalPadLocalA.x, 0f, PortalPadLocalA.y + separation);

        public static Vector3 PortalPadB(float separation) =>
            new Vector3(PortalPadLocalB.x, 0f, PortalPadLocalB.y - separation);

        public static Vector3 PortalPad(int raft, float separation) => raft == RaftA ? PortalPadA(separation) : PortalPadB(separation);

        public static Vector3 PortalExitA(float separation) =>
            new Vector3(PortalExitLocalA.x, 0f, PortalExitLocalA.y + separation);

        public static Vector3 PortalExitB(float separation) =>
            new Vector3(PortalExitLocalB.x, 0f, PortalExitLocalB.y - separation);

        public static bool IsOnPortalPadA(float x, float z, float separation)
        {
            Vector3 c = PortalPadA(separation);
            float dx = x - c.x, dz = z - c.z;
            return dx * dx + dz * dz <= PortalTriggerRadius * PortalTriggerRadius;
        }

        public static bool IsOnPortalPadB(float x, float z, float separation)
        {
            Vector3 c = PortalPadB(separation);
            float dx = x - c.x, dz = z - c.z;
            return dx * dx + dz * dz <= PortalTriggerRadius * PortalTriggerRadius;
        }

        /// <summary>-1 = not on a pad, otherwise the raft whose pad contains the point.</summary>
        public static int PortalPadAt(float x, float z, float separation)
        {
            if (IsOnPortalPadA(x, z, separation)) return RaftA;
            if (IsOnPortalPadB(x, z, separation)) return RaftB;
            return -1;
        }

        /// <summary>Where a chef standing on <paramref name="fromRaft"/>'s pad arrives (the other raft's exit).</summary>
        public static Vector3 PortalDestination(int fromRaft, float separation) =>
            fromRaft == RaftA ? PortalExitB(separation) : PortalExitA(separation);

        /// <summary>A chef that has dwelt <paramref name="dwellSeconds"/> on a pad with no cooldown left is sent across.</summary>
        public static bool ShouldTeleport(float dwellSeconds, float cooldownSeconds) =>
            cooldownSeconds <= 0f && dwellSeconds >= PortalDwellSeconds;
    }
}
