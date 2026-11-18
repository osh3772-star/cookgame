# Claude Opus — Story 4-2 playable integration (implemented / awaiting verification)
Isolated checkout `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration` (base `73c41d1`, uncommitted). The shared scene and root checkout were not edited.
Entry: base campaign level **`story-4-2`** → course **`course_story_4_2_raft_kitchen`**.

Changed files (complete paths):
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/campaign/CampaignLevelCatalog.ts`: `story-4-2` title, `candidate`, launch `?mode=kitchen34&course=course_story_4_2_raft_kitchen&quality=low`.
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/campaign/KitchenCampaignRound.ts`: `STORY42_DURATION_SECONDS_DEV` (= course `STORY42_ROUND_DURATION_SECONDS_DEV`, 240) and the `story-4-2` round (development timing).
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/kitchen/Kitchen34PlayController.ts`:
  - **Preset:** `course_story_4_2_raft_kitchen` (`story42Course`): salads, fried chicken/potato/combo; crates carry their defaults. Washing is required (north sink, south plate return).
  - **Course start:**
    - `Story42RaftRuntime` registers raft stations at the current offsets (fry baskets, plates, crates, belt counters, trash bins, boards, sink, return, serving);
    - `registerEngineExtras()`;
    - scene `setStory42CourseActive` + `setStory42RaftOffsets`.
  - **Each tick** (`tick`/`tickTicks`), `advanceStory42Course(dt)`:
    - steps the runtime with grounded chefs only;
    - re-places stations, carries riders (1–4 chefs, rider-pose channel);
    - the rim belts move items into the trash;
    - a grounded chef whose centre is over water falls (shared `ChefFallState`, `CHEF_FALL_CONFIG_DEV`): the held item is lost through `loseActorHeldEntity('water')` (vessels queued for recovery), and work hold and bellows are released;
    - respawn at the chef's raft spawn when ready;
    - scene offsets and belt visuals updated.
  - **Hooks:**
    - candidates, colliders and walkability (`isMovementAllowed`: deck, plus the DEV open-gap step-in);
    - spawns, movement/view bounds, flight `sampleFloor` / `platformPose` (floor items ride the rafts), throw clamp;
    - custom-layout flag, rider/pause flag lists;
    - `getChefFallState` for 4-2 (the app's existing fall visibility and input gating).
  - **Accessors:** `isStory42CourseActive()`, `getStory42MotionSnapshot()`.
  - **Lifecycle:** retry and course switch re-run activation (fresh runtime, clock and fall states). Dispose clears them. Pause (dt 0) advances nothing.
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/story16/Story16PlayableApp.ts`: extra-chef placement keeps the authored 4-2 spawns for chefs 3 and 4.
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/levels/Story42RaftRuntime.ts`:
  - `STORY42_GAP_STEP_IN_DEV`;
  - `isInWaterGap(x,z)`;
  - `isMovementAllowed(x,z,radius)`: footprint on deck, or overhanging or stepping into the open gap between the facing rims; never past the outer rims.

Scene contract (Gemini, main; sent through the coordinator and **awaiting confirmation**; this checkout calls them directly, so it compiles only after they exist):
- `setStory42CourseActive(active: boolean)` on every course activation;
- `setStory42RaftOffsets(offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>>)` at activation and every tick (raft group positions);
- `setStory42BeltVisuals(items: readonly Story42BeltItemVisual[])` every tick (`{entityId, stationId, position}`, optional smoothing).

Types come from `Story42RaftRuntime.ts` / `Story42KitchenLayout.ts`. Fall visibility comes from `getChefFallState`.

Cooking, serving and washing are generic stations: chop on the boards, fry baskets in the fryers, plate, serve at the south hatch, dirty plates to the south return, wash at the north sink.

DEV / unmeasured:
- raft schedule (25 s apart / 4 s closing / 20 s docked / 4 s opening);
- crossing only while docked;
- the gap step-in fall rule, the fall and respawn timings (shared DEV config), and respawn at the authored spawn;
- belt dwell 1 s and belt-end disposal (vessels kept);
- round 240 s; all coordinates.

Fubuki checks:
- campaign → story-4-2 → 240 s round;
- crossing only when docked;
- 1–4 chefs ride both rafts;
- stepping into the gap → fall → item lost (vessel recovered) → respawn;
- belt items reach the trash;
- full fry/salad loop with washing;
- pause, retry and exit.

Not run: tests, typecheck, lint, build, browser.
