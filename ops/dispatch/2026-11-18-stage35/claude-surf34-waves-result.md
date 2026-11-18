# Claude Opus — Surf 'n' Turf 3-4 wave-driven four-phase kitchen (implemented / awaiting verification)
- Existing systems checked: there is no Surf 3-4 level. The Surf DLC only has the generic `course_dlc_blender_smoothie` / `course_dlc_grill_skewer` presets and the shared DLC grill/blender/bellows station kinds. So I added one level module: **`src/visual/levels/SurfStory34WaveKitchen.ts`** (pure; no central, scene, catalog or engine edits).
- Phases follow the wave22-v2 stills: 0 `split` (centre wall), 1 `belts` (grill and blender swap; two belts into a trash bin), 2 `wind` (two boards slide on rails), 3 `maze` (S passage, scattered crates).
  - Station identity is stable: every id exists in every phase. A phase either places a station (position, work point, facing) or parks it offstage (not interactable, no collider).
  - Items on a station stay with that station, and items in hands are never touched. The module creates, moves or deletes no items.
- API:
  - Timeline: `getSurf34WaveSnapshot(simSeconds)` → `{phase, phaseId, phaseSeconds, wave:{fromPhase,toPhase,progress}|null}`. The layout switches at the wave apex (progress 0.5), and the maze persists.
  - Stations: `surf34StationsForPhase(phase, phaseSeconds)` places phase-2 wind boards via `surf34WindBoardX`. Also `surf34OffstageStationIds(phase)`, `SURF34_ALL_STATIONS_HOME`, `SURF34_STATION_IDS`.
  - Movement: `surf34CollidersForPhase(phase, phaseSeconds)` (stations, plus belt boxes in phase 1), `surf34MovementBoundsForPhase`, `isSurf34PositionWalkable`, and `surf34ResolveFreeSpot(x, z, colliders)` for chefs or floor items covered by a relocated station.
  - Belts: `SURF34_BELTS_DEV`, `surf34BeltLength`, `surf34BeltPointAt` for a `ConveyorLaneState` per belt ending at `s34s_trash`.
  - Metadata: `SURF34_COURSE_ID` `course_surf_3_4_wave_beach`, `SURF34_RECIPE_IDS`, `SURF34_COURSE_METADATA`.
- DEV, not measured: every coordinate and the 15×10-tile room; phase 55 s, wave 3 s; wind hold 6 s / slide 2 s; belt path, direction and speed 0.6. Also DEV:
  - recipe mapping (chicken/tomato skewer; banana, banana-pineapple and strawberry smoothies);
  - strawberry standing in for the unlisted mango-like crate;
  - the serving station and clean plate return, which are not visible in the stills (no sink, so no washing).
- Central integration needed (one owner):
  1. Add a preset `course_surf_3_4_wave_beach` (recipes, `surf34Course: true`, crate defaults) and register `SURF34_ALL_STATIONS_HOME` with the simulation at course start.
  2. Each tick, read `getSurf34WaveSnapshot(courseSimSeconds)`:
     - set `activeStationMap`/work coords from `surf34StationsForPhase`, and delete `surf34OffstageStationIds`;
     - use them as `findNearestStation` candidates;
     - `getCourseObstacles` → `surf34CollidersForPhase`; walkability → `isSurf34PositionWalkable`;
     - on a phase change, push covered chef poses through `surf34ResolveFreeSpot` (rider-pose path) and relocate covered floor items.
  3. Phase 1: run two belts that move entries along `surf34BeltPointAt` and trash them at the end.
  4. Scene: mount holders per station id, move them to the phase pose, hide offstage ones; wave visual from `wave.progress`.
  5. Grill, blender and bellows reuse the existing DLC grill/bellows ticks with these station ids. Reset the course clock on retry.
- Fubuki checks after wiring: items kept on relocated stations and in hands across all three waves; offstage stations unusable and not colliding; chefs not trapped inside relocated stations; belt items reaching the trash; wind boards sliding and still usable; maze passable; 1–4 players. Not run: tests, typecheck, lint, build, browser.
