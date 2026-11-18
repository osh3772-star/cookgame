# Claude Opus — Surf 'n' Turf 3-4 runtime (implemented / awaiting verification)
- New `src/visual/levels/SurfStory34Runtime.ts` (owns the level runtime; builds on `SurfStory34WaveKitchen.ts`). It composes existing systems only:
  - the `KitchenSimulation` public entity APIs (`addActor`, `addStation`, `pickupEntity`, `placeHeldOnStation`, `trashHeldContents`, `getRuntimeEntitiesSnapshot`), driven by a hidden system actor `surf34_wave_system`;
  - `ConveyorLaneState` for the two phase-1 belts (hidden slot stations, the same pattern as the Kevin shuttle belts);
  - the layout, collider, wind and free-spot functions of the wave module.
- Behaviour, all DEV policy:
  - **Waves:** the layout switches at the wave apex.
  - **Items on stations leaving the stage** (including belt slots) wash onto the nearest free on-stage worktop. If none is free, they stay on their offstage station.
  - **Never touched:** carried items, and station identity.
  - **Chefs and floor items** covered by the new layout move to the nearest free spot. Phase-2 wind boards push chefs as they slide.
  - **Belts:** belt ends feed the trash. Ingredients are consumed; vessels are emptied and left on the bin, or wait at the exit while the bin is occupied. Vessels are never destroyed.
- API: `new SurfStory34Runtime(simulation)`:
  - setup: `getRegistrationStations()`, `registerEngineExtras()`, `getInitialSync()`, `reset()`;
  - queries: `activeStations()`, `colliders()`, `isWalkable(x,z)`, `movementBounds()`, `getSnapshot()`;
  - interaction: `interactBeltIntake(actorId, stationId)` → result or `null` when the station is not an intake;
  - per tick: `step(dt, chefs[{actorId,x,z}], floorItems?[{entityId,x,z}])` → `{snapshot, phaseChanged, stationUpserts, stationRemovals, slotWorkPoints, chefOverrides, floorItemMoves, washedUp, disposed}`.

  A zero step is a pause: nothing advances.
- Minimal wiring for the shared owners (Kitchen34PlayController):
  1. **Preset:** `course_surf_3_4_wave_beach` with `recipeIds: SURF34_RECIPE_IDS`, a flag `surf34Course`, and `requiresWashOnReturn` false (`SURF34_COURSE_METADATA`).
  2. **Course start:** `this.surf34 = new SurfStory34Runtime(this.simulation)`.
     - Use `surf34.getRegistrationStations()` as `activeStations` in the existing registration loop (crate defaults on, like the story courses).
     - Then call `surf34.registerEngineExtras()`.
     - Apply `getInitialSync()`: upsert into `activeStationMap`/`activeStationWorkCoords`, delete the removals from `activeStationMap`.
     - Activate the existing bellows tool on `s34s_bellows_hook` and grill heat on `s34s_grill`, as for the DLC grill.
  3. **tick/tickTicks:** call `surf34.step(dt, chefPoses, floorItems)` once per frame with `dt > 0`.
     - Apply upserts and removals, merge `slotWorkPoints` into work coords.
     - Write `chefOverrides` into `chefPoses` and set `pendingRiderPoses` to them (the app already applies rider poses).
     - Move `floorItemMoves` through the flight floor-item store if available.
  4. **Hooks:** `findNearestStation` candidates → `surf34.activeStations()`; `getCourseObstacles` → `surf34.colliders()`; `isCoursePositionWalkable` → `surf34.isWalkable`; movement/view bounds → `surf34.movementBounds()` / `SURF34_VIEW_BOUNDS_DEV`; include the flag in `isCustomLayoutCourseActive`.
  5. **interactAt:** before the generic path, `const r = this.surf34?.interactBeltIntake(this.actorId, target.stationId); if (r) return r;`.
  6. **Retry / course switch:** `surf34.reset()` with the rest of the course reset, and spawn poses from a DEV list.
  7. **Scene (Kitchen34InteractiveScene):** mount station holders for `getRegistrationStations()`. On each upsert, move the holder to the station pose; hide holders for removals. Draw belt items from the slot work points, and a wave sweep from `snapshot.wave.progress`.
- DEV, unmeasured: the wash-up, displacement and belt-disposal policy, belt slot count 4 / spacing 0.45 / surface 0.83, plus everything already marked DEV in the wave module (positions, timings, recipes, the serving and return stand-ins).
- Fubuki checks after wiring: items survive each wave (on stations, in hands, washed-up), offstage stations unusable, chefs pushed out by relocation and wind boards, belt items reach the bin (ingredients gone, plates and cups kept on the bin), pause/retry, 1–4 players. Not run: tests, typecheck, lint, build, browser.
