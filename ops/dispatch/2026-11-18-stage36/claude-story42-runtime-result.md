# Claude Opus — Story 4-2 raft runtime (implemented / awaiting verification)
Main checkout. New files only; the campaign, shared controller and scene were not edited. Built on the landed `Story42KitchenCourse.ts` / `Story42KitchenLayout.ts` and the preview pack `work/references/story42-gameplay-3bLGwWYIu3U/`: 03:48 separated with a water gap, 01:57 docked with touching rims, an L belt into each raft's trash.

Implemented files:
- **`src/visual/levels/Story42RaftMotion.ts`** — pure raft motion between the course's separated and docked offsets.
  - `getStory42RaftMotionSnapshot(simSeconds, config?)` → `{offsets, phase: separated|closing|docked|opening, closure 0..1, docked, cycleIndex, phaseSeconds}`.
  - `STORY42_RAFT_MOTION_CONFIG_DEV` 25 / 4 / 20 / 4 s, smoothstep, starting separated.
- **`src/visual/levels/Story42FloorGeometry.ts`** — deck union at the current offsets.
  - `isStory42PositionWalkable(x, z, offsets)`: chef rim fully on deck. The water gap blocks crossing; touching rims form a seamless crossing when docked.
  - `story42RaftAt`, `story42DeckRects`, `story42PlatformId` / `story42RaftIdFromPlatform` for floor items.
- **`src/visual/levels/Story42RaftRuntime.ts`** — `new Story42RaftRuntime(simulation, config?)`:
  - setup and lifecycle: `getRegistrationStations()`, `registerEngineExtras()` (system actor `story42_raft_system`), `reset()`, `elapsedSeconds`;
  - queries: `getOffsets()`, `getMotionSnapshot()`, `activeStations()`, `colliders()`, `isWalkable(x,z)`, `raftAt(x,z)`, `spawnPose(actorId)`;
  - floor items: `sampleFloor(x,z)` (deck → riding platform, else water) and `platformPose(platformId)`;
  - per tick: `step(dt, chefs[{actorId,x,z,yaw}])` → `{motion, moved, stationUpserts, riderPoses, beltHops, disposed, beltVisuals}`.
  - Behaviour:
    - **Riders:** chefs are captured per raft before the move and carried by that raft's displacement through the shared `IslandRiderTransport`, so every seated chef rides (co-op).
    - **Stations and colliders:** re-placed from the course functions whenever the rafts move.
    - **Belts:** the belt tiles are the course's own counters, so chefs place onto any tile normally.
      - Each tile dwells `0.7 / speed` (1 s DEV), then hops its item to the next free tile using `pickupEntity` / `placeHeldOnStation`.
      - The last tile empties into the trash with `trashHeldContents`: ingredients are consumed; vessels are emptied and stay on the tile (never destroyed).
      - `beltVisuals` gives interpolated item positions for smooth drawing.
    - **Pause:** `step(0)` advances nothing.
- Reuse note: the shared continuous `ConveyorLaneState` is not used, because items placed by chefs onto mid-belt counters cannot be inserted into its start-only lane. Transport uses the shared engine entity APIs instead.

Integration hooks for the owners (not done here):
1. Course start: register `getRegistrationStations()`, then `registerEngineExtras()`.
2. Each tick after chef movement, call `step(dt, chefPoses)`, then:
   - apply `stationUpserts` to the interactive map and work points;
   - write `riderPoses` to chef poses and the rider-pose channel;
   - feed `beltVisuals` to the scene.
3. Point candidates, obstacles, walkability, spawn, flight `sampleFloor` / `platformPose`, and bounds (`STORY42_*_BOUNDS_DEV`) at the runtime.
4. Scene: move each raft group by `getOffsets()`.
5. Call `reset()` on retry and course switch.

DEV / unmeasured:
- raft schedule, period, travel time, easing, and any lateral sway (only the two endpoint poses are observed);
- belt speed and dwell, belt-end disposal (vessel kept on the last tile), rider inset, footprint radius, the water hazard (no fall/respawn added).

Fubuki checks after wiring:
- crossing only while docked;
- chefs and floor items ride each raft through closing and opening;
- stations stay reachable as they move;
- belt items hop along the counters into the trash (ingredients gone, plates kept and emptied);
- blocked tiles wait;
- pause, retry, 1–4 players.

Not run: tests, typecheck, lint, build, browser.
