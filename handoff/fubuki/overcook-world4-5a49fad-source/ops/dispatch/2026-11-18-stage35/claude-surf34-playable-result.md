# Claude Opus — Surf 'n' Turf 3-4 playable integration (implemented / awaiting verification)
Isolated checkout: `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration`, base `4d1abd0`. Not committed; Astra merges with the concurrent 4-1 work. The main checkout and the shared scene were not edited.

Changed files (relative):
- `src/visual/campaign/CampaignLevelCatalog.ts`:
  - `campaign: 'base' | 'surf_n_turf'`, `kind` adds `'surf_story'`;
  - new `SURF_CAMPAIGN_LEVELS` entry `surf-3-4` (candidate, launch `?mode=kitchen34&course=course_surf_3_4_wave_beach&quality=low`);
  - `getSurfCampaignLevels()`, `getAllCampaignLevels()`; `getCampaignLevel` also finds Surf ids. The base list (45) is unchanged.
- `src/visual/campaign/CampaignSelectApp.ts`: the default list is `getAllCampaignLevels()`, with a new "Surf 'n' Turf" group for `surf_story` entries.
- `src/visual/campaign/KitchenCampaignRound.ts`: `SURF34_DURATION_SECONDS_DEV = 240` and a round for `course_surf_3_4_wave_beach` (levelId `surf-3-4`, development timing).
- `src/visual/kitchen/Kitchen34PlayController.ts`:
  - **Preset:** `course_surf_3_4_wave_beach` (`surf34Course`), with Surf DLC recipes via the existing `allowDlcCandidateIds`. `requiresWashOnReturn` is false (the stills show no sink).
  - **Course start:**
    - creates `SurfStory34Runtime(simulation)` after the simulation;
    - registers `getRegistrationStations()` in the normal station loop (crate defaults on);
    - calls `registerEngineExtras()` (belt slots + system actor);
    - applies the phase-0 `getInitialSync()`.
  - **Per tick** (both `tick` and `tickTicks`), `advanceSurf34Course(dt)`:
    - calls `step(dt, chefPoses, floorItems)` once;
    - applies station upserts and removals to `activeStationMap`/work coords, and the belt slot work points;
    - writes chef displacement into `chefPoses` + `pendingRiderPoses`, the rider path the app already applies;
    - moves displaced floor items on their flight floor records;
    - sets the wave message on a phase change and calls `setSurf34TimelineTime(runtime.elapsedSeconds)`.
  - **Hooks:**
    - `findNearestStation` → `surf34.activeStations()`;
    - `getCourseObstacles` → `surf34.colliders()`;
    - `isCoursePositionWalkable(For)` → `surf34.isWalkable`;
    - spawn → `getSurf34SpawnPose`; movement/view bounds;
    - `isCustomLayoutCourseActive` includes Surf 3-4; flight floor (sea = water) and room clamp;
    - paused-frame rider reset.
  - **Interaction:** `interactAt` checks the phase-2 belt intake first (`interactBeltIntake`), before the shuttle and generic paths. Co-op `*For` calls share this path.
  - **Accessors:** `getSurf34Snapshot()` and `isSurf34CourseActive()`.
  - **Lifecycle:** course switch/retry re-runs activation (`selectCoursePreset`), which creates a fresh runtime with clock, lanes and slots at the start. Dispose clears the runtime. Pause (dt 0) advances nothing.
- `src/visual/story16/Story16PlayableApp.ts`: the extra-chef placement keeps authored spawns for Surf 3-4, like 3-4 to 3-6.
- `src/visual/levels/SurfStory34Runtime.ts`: `elapsedSeconds` getter (the clock shared with the scene).
- `src/visual/levels/SurfStory34WaveKitchen.ts`: `SURF34_SPAWN_POSES_DEV` / `getSurf34SpawnPose` (phase-0 sides, DEV).

Agreed scene hooks (Copilot, on main; called directly here, so this checkout compiles only after merge):
- `sceneView.setSurf34CourseActive(active)` — called on every course activation (false for other courses);
- `sceneView.setSurf34TimelineTime(seconds)` — called with the runtime's elapsed gameplay seconds each tick, including 0 at course start.

Behaviour comes from the runtime: wave layout swaps, items washing up onto worktops, never touching held items, belts disposing into the trash (vessels kept), chef and floor-item displacement and wind-board pushes.

Limits / DEV:
- All layout coordinates, timings, belts and recipes are DEV, as listed in the wave and runtime reports.
- The bellows can be picked up and hung on the Surf hook, but its blowing boost stays tied to the base kitchen grill id, so the Surf grill cooks at the normal rate.
- No `public/prototype.html` card was added; the campaign select screen is the entry point.

Fubuki checks after merge:
- select screen Surf group → launch → 240 s round;
- all three waves keep station and hand items;
- offstage stations unusable;
- chefs and floor items pushed out of new stations;
- phase-2 belt intakes → trash;
- wind boards push chefs;
- pause, retry and course switch;
- 1–4 players.

Not run: tests, typecheck, lint, build, browser.
