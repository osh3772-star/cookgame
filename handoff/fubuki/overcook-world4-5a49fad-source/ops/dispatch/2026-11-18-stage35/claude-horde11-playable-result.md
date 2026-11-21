# Claude Opus — Hangry Horde 1-1 playable integration (implemented / awaiting verification)
Isolated checkout `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration`, base `34ed20b` (Story 4-1 + Surf 3-4 merged), uncommitted. Root checkout and shared scene not edited.

- Entry: campaign level id **`horde-1-1`** → course id **`course_dlc_hangry_horde_1_1_soup`** (`?mode=kitchen34&course=course_dlc_hangry_horde_1_1_soup&quality=low`).

Changed files (complete paths):
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/campaign/CampaignLevelCatalog.ts`
  - `campaign` adds `'hangry_horde'`, `kind` adds `'horde_story'`;
  - `HORDE_CAMPAIGN_LEVELS` holds `horde-1-1` (candidate);
  - new `getHordeCampaignLevels()`; `getAllCampaignLevels()` and `getCampaignLevel()` include it. Base and Surf lists are unchanged.
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/campaign/CampaignSelectApp.ts`: new "배고픈 무리의 밤" group for `horde_story`.
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/campaign/KitchenCampaignRound.ts`: `HORDE11_DURATION_SECONDS_DEV` (= course `HANGRY_HORDE11_ROUND_DURATION_SECONDS_DEV`, 240) and a round for the course (`horde-1-1`, development timing, normal countdown).
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/kitchen/Kitchen34PlayController.ts`:
  - **Preset:** `course_dlc_hangry_horde_1_1_soup` (`hangryHorde11Course`), recipes `HANGRY_HORDE11_RECIPE_IDS`.
  - **Policy:**
    - course-local `extraRecipes: HANGRY_HORDE11_RECIPE_CANDIDATES` (onion+potato+carrot and onion+potato+leek soups on a plate);
    - pot capacity 3 and boil time from `HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV`;
    - dirty return requires washing (sink), wash 2 / return delay 4 ticks.
  - **Course start:**
    - registers `HANGRY_HORDE11_STATIONS` with their stable ids (crate defaults, `pot_1`/`pot_2` on the soup hobs, `plate_1`/`plate_2` on the bowl counters, return, sink, serving hatch, prep device as `chopping_board`);
    - creates `HangryHorde11SoupRuntime`;
    - calls `scene.setHangryHorde11CourseActive(true)` (false for every other course).
  - **Interaction** (`interactAt`, before the generic path; co-op `*For` calls share it):
    - held vegetable at a soup hob → `addHeldToPot` (prepared soup vegetables only; raw, foreign or full are rejected);
    - held empty clean plate at a soup hob → `ladleIntoHeldPlate`;
    - held pot at a plate → `pourHeldPotOntoPlate` (the pot stays and is reusable).
    - Everything else stays generic:
      - crate pickup;
      - placing a raw vegetable on the prep device;
      - real button prep = the normal work action (`workOnBoard`), with the same entity becoming `prepared`;
      - pickup;
      - pot/plate placing;
      - serving at the hatch;
      - dirty return and sink washing.
    - No item is created or duplicated.
  - **Hooks:** candidates, colliders (stations + south table), walkability (`isHangryHorde11PositionWalkable`), spawns (`getHangryHorde11SpawnPose`, 4 DEV seats), movement/view bounds, flight floor and throw clamp, `isCustomLayoutCourseActive`.
  - **Accessors:** `isHangryHorde11CourseActive()`, `getHangryHorde11PotState(stationId)`.
  - **Lifecycle:** retry and course switch re-run activation (fresh runtime, scene hook toggled); dispose clears the runtime. Pause = dt 0 (the engine does not tick).
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/story16/Story16PlayableApp.ts`: extra-chef placement keeps the authored Horde spawns for chefs 3 and 4.

Handoff notes:
- **Scene** (Copilot, main working tree, merges after OMH's visual):
  - this checkout calls `setHangryHorde11CourseActive(active)` directly, so it compiles only after that merge;
  - prep and pot visuals come from the existing `syncFromPlayState` projection (no separate sync call);
  - `getHangryHorde11StationWorkPoints()` returns the same `HANGRY_HORDE11_STATIONS` the controller registers.
- **Course data** (OpenCode) and **prep visual** (OMH / Hermes) are used as-is. The prep visual mirrors the simulation entity and never spawns items.
- **DEV / unmeasured:**
  - the soup recipe combinations (source-backed; their order weights are not);
  - the plate as vessel (no bowl kind);
  - pot capacity 3, boil time, score, round 240 s, all coordinates and spawns.
  - Serving hatch and dirty return are inferred stations per the course data.
- **Throw-into-pot gate (closed):** hand and projectile deposits now share one rule, `HangryHorde11SoupRuntime.checkPotInput(potStationId, ingredientId, prep)`. It accepts only prepared soup vegetables into a present pot that is not ruined or full.
  - The hand path (`addHeldToPot`) uses it.
  - In the controller's flight `tryLandStation`, a Horde landing on any station holding a pot is checked first. A rejection returns `{ ok: false, reason }` through the existing failed-landing path, so the item stays a WORLD floor item with no loss or duplication.
  - Accepted landings use the unchanged shared `landWorldIngredientOnStation`.
  - Pot routing for hand deposit and ladling now keys on "station holds a pot" (`hasPotAt`), so a pot set down off its hob keeps the same rules.
  - Other courses are untouched: the gate only runs while the Horde runtime exists.
  - Changed for this fix:
    - `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/levels/HangryHorde11SoupKitchen.ts` (`checkPotInput`, `hasPotAt`, `addHeldToPot` refactor);
    - `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/kitchen/Kitchen34PlayController.ts` (landing gate, pot-presence routing; removed the unused hob id set).

Fubuki checks:
- the select screen shows a Horde group → launch → 240 s round;
- crate → prep device (C presses) → prepared;
- raw vegetables rejected by the pot;
- 3 vegetables cook and plate (both directions);
- serve → dirty return → sink → reuse;
- pots and plates never duplicated;
- pause, retry and course switch;
- 1–4 players.

Not run: tests, typecheck, lint, build, browser.
