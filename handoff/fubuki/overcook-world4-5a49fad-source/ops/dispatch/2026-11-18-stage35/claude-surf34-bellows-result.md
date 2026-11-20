# Claude Opus — Surf 3-4 bellows / grill gap (implemented / awaiting verification)
Isolated checkout `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration` (base `ac30745`, uncommitted). Root checkout not edited.

Changed file: `src/visual/kitchen/Kitchen34PlayController.ts` (only).
- Cause: the per-frame and course-start heat-rate refresh used the fixed base-kitchen id `GRILL_STATION_ID` (`k34_dlc_grill`).
  - Pumping already targeted the faced station id, so on Surf 3-4 a pump boosted `s34s_grill`, but nothing refreshed or reset that grill afterwards.
  - The Surf grill could therefore stay boosted after the work ended.
- Fix, reusing the shared `BellowsWorkTracker` (no new mechanism):
  - **Course grills:** course start records `courseGrillStationIds` from the course's registered stations (`simKind === 'grill'`): the DLC grill on the base kitchen, `s34s_grill` on Surf 3-4, and none elsewhere.
  - **Per-frame rates:** `applyGrillHeatRates()` (course start and every frame) writes each course grill's rate via `bellows.applyToSimulation(sim, id)`. It is boosted only while bellows work targets that exact id.
  - **Offstage grills:** a course grill missing from `activeStationMap` (offstage in a phase) cannot be boosted. Work targeting it ends with `target_lost` and it stays at the base rate.
  - **Snapshot:** `getGrillHeatSnapshot()` reports the course's grill (`primaryGrillStationId()`, falling back to the base constant).
  - **Dispose:** clears the list.
- Moving stations: the grill id is stable across the wave layouts (grill and blender side swaps) and wind phases.
  - The runtime updates the grill's world pose and work point in `activeStationMap` each tick.
  - `findNearestStation` only sees on-stage stations at their current pose, so the normal pump (`workAt`), the held-key refresh and the per-frame validity check all follow the moved grill.
  - When the grill moves away from the holder, the target is lost and the work ends.
- Preserved:
  - base-kitchen barbecue semantics (same grill id, same tracker and policy, same messages);
  - hook pick-up and put-down by `tool_hook` kind;
  - one bellows holder at a time, with the existing per-actor hold/latch, so local co-op ownership is unchanged.
  - Courses without a grill have an empty list, so nothing changes for them.
- DEV: bellows boost multiplier and hold window are the existing development policy (M-DLC-01, unmeasured).
- Fubuki checks:
  - pump on the Surf grill in every layout, including the phase-2 side swap and phase-3 corners;
  - the boost ends after release, and when the grill relocates at a wave;
  - base-kitchen grill boost unchanged;
  - co-op: only the holder pumps;
  - other courses unaffected.

  Not run: tests, typecheck, lint, build, browser.
