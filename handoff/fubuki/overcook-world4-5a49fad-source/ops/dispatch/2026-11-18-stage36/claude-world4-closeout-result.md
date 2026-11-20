# Claude Opus — World 4 closeout: Story 4-3 to 4-6 playable wiring (implemented / awaiting verification)
Isolated checkout `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration` (base `02859f4`, uncommitted). No scene, runtime, course-data, level or root-checkout file was edited. No new levels, online play, QA, tests, build or commits.

## Changed files (complete paths)
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/kitchen/Kitchen34PlayController.ts`
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/campaign/CampaignLevelCatalog.ts`
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/campaign/KitchenCampaignRound.ts`
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/story16/Story16PlayableApp.ts`
- `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/ops/dispatch/2026-11-18-stage36/claude-world4-closeout-result.md` (this report)

`CampaignSelectApp.ts` needed no change: World 4 entries come from the catalog.

## Campaign entry
| Level | Course id | Title | Round |
|---|---|---|---|
| `story-4-3` | `course_story_4_3_conveyor_burger` | 스토리 4-3 · 컨베이어 버거 주방 | 240 s (course DEV) |
| `story-4-4` | `course_story_4_4_temple_fry` | 스토리 4-4 · 늪지 사원 튀김 주방 | 210 s (observed 03:30 READY) |
| `story-4-5` | `course_story_4_5_sushi_kitchen` | 스토리 4-5 · 초밥 주방 | 240 s (DEV; unresolved) |
| `story-4-6` | `course_story_4_6_mine_burger` | 스토리 4-6 · 광산 주방 | 240 s (DEV; unresolved) |

- All four are `candidate`, with launch `/fixtures/web/story-1-6/?mode=kitchen34&course=<id>&quality=low`.
- The app accepts the ids because it validates `course=` against `KITCHEN34_COURSE_PRESETS`.

## Controller integration
- **One course table, not flag chains:** `WORLD4_COURSE_SPECS` (keys `story43`..`story46`) holds each course's stations, colliders, floor test, spawns, movement/throw/view bounds, off-floor hazard, double-span stations and HUD summary.
- **Presets:** four presets with `world4Course: <key>`; crates use each course's own default ingredients.
- **One branch at the top of each shared hook:**
  - stations at course start and nearest-station candidates;
  - double-span targeting and flight obstacles;
  - course obstacles;
  - walkability (both variants);
  - flight floor sampling (off-floor → `abyss`, or `water` for 4-4);
  - throw clamp, spawns, movement/view bounds, custom-layout flag;
  - pause/rider flag lists, dispose.
- **Per tick:** `advanceWorld4Course(dt, …)` runs in both `tick` and `stepTicks`.
- **Accessors:** `getWorld4CourseKey()`, `getWorld4Snapshot()`.
- **App:** extra chefs 3–4 keep the authored course spawns (`getWorld4CourseKey() !== null`).
- **Shared flows:** recipe, serve, return and wash use the existing engine.
  - Washing is required on all four (sink plus dirty return in each layout; 4-5/4-6 roles are DEV candidates).
  - Orders arrive through the shared order-arrival state.
- **Lifecycle:** retry and course switch rebuild the runtimes. Pause (dt 0) advances nothing and clears rider poses. Dispose clears everything.

| Course | Gameplay mechanic wired |
|---|---|
| 4-3 | OpenCode `Story43ConveyorRuntime`, one per course start; `step(dt, chefs, floorItems)` each tick. Chefs on the clockwise belt ring are carried (rider-pose channel). Loose WORLD ingredients (not in flight, not on a platform) ride the belts; their identity is kept and only positions update. Belt travel goes to the scene. Burger basic/cheese/cheese-lettuce; 2 hobs + pans, 2 boards, 3 plates; dirty return → sink. The extinguisher is activated at the red stand `s43_extinguisher_stand` (DEV). |
| 4-4 | Gemini `Story44SlidingCounters`, one per course start; `update(dt)` each tick. When a bank moves, the four bank counters update their interactive map and work points, colliders follow `getCollisionBoxes()`, and chefs in the way are pushed clear by `resolveChefPush` (rider channel). Items on a bank counter stay owned by that station (engine identity preserved). Bridges/islands walkable; river = `water` for thrown items. Fried chicken/potato/combo, 2 fryers + baskets; right return → left sink. |
| 4-5 | Fixed single kitchen: nori/rice (north) and cucumber/shrimp/fish (south) crates, 2 hobs + pots (rice), 2 boards, 2 plates, serving hatch; east return → sink. Sashimi fish and sushi cucumber/fish/mixed. |
| 4-6 | Fixed west/east banks with the two crossing spans walkable and the central channel blocked. Burger 4 variants; 2 pan hobs, 2 boards, 4 plates; west return → sink, west trash. |

## Scene contract
**Confirmed by the coordinator as the common interface** (msg_2dfc36b04e96). The exact names and types below went to the Gemini World 4 scene owner, who implements them.
- The controller calls them through a typed optional port (the Story 4-1 pattern), because the methods are not yet in this checkout's scene.
- Once Gemini's scene lands, the calls take effect with no controller change. The port can then become direct calls.

| Method | Called |
|---|---|
| `setStory43CourseActive(active: boolean)` | every course activation |
| `setStory43BeltTravel(travel: Readonly<Record<string, number>>)` | course start and every tick (per-segment belt scroll from the runtime) |
| `setStory44CourseActive(active: boolean)` | every course activation |
| `setStory44BankOffsets(offsetsZ: Readonly<Record<Story44SlidingBankId, number>>)` | course start and every tick (bank groups and their station anchors move by these Z offsets) |
| `setStory45CourseActive(active: boolean)` | every course activation |
| `setStory46CourseActive(active: boolean)` | every course activation |
| `setStory46AtmosphereTime(simulationSeconds: number)` | course start (0) and every tick |

- Mount each course's stations from its course data so the shared item rendering at station anchors works.
- For 4-4, the four bank stations must ride their bank group.
- Visual or model gaps go to Fubuki (no generated geometry).

## Dependencies (separate from this change)
1. **`src/visual/levels/Story43ConveyorRuntime.ts`** (OpenCode; on main, not in this checkout): must merge here.
   - **Compile defect:** it declares both `private elapsedSeconds = 0;` and `public get elapsedSeconds()` (TS duplicate identifier).
   - Fix: rename the private field (e.g. `elapsedSec`). The DeepSeek worker owns this fix.
   - The integration targets the public API; the controller does not read that getter.
2. **`src/visual/levels/Story44SlidingCounters.ts`** (Gemini; on main): must merge here. Uses the existing `PeriodicAxisMotion.ts`.
3. **Scene methods above** (Gemini): until they land, all four courses still play, but their layouts are not drawn.
4. Until 1 and 2 are merged, this checkout does not type-check.

## Missing mechanics (declared, not invented)
- **4-6 crossing spans:** no frame proves motion (`STORY46_MOVING_SURFACE_STATUS`), so they stay fixed and walkable. A moving-span runtime needs source evidence first.
- **4-5 hot appliances:** exact type is unconfirmed; they are wired as the course data's hobs with pots for rice. The sink/return roles are DEV candidates.
- **4-4/4-5/4-6:** no extinguisher stand exists in the data, so no extinguisher. 4-4's red prop is unconfirmed (`STORY44_EXTINGUISHER_STATUS`).
- **Hazards:** no fall/respawn on 4-3/4-4/4-6. Chefs cannot leave the floor (walkability), and only thrown items are lost to the chasm, river or channel.
- **Not used:** opening order queues (4-3/4-4 data), star thresholds, and per-player-count spawn slots. Orders come from the shared arrival state.

## DEV / unmeasured
- All coordinates and bounds.
- 4-3: belt speed 0.65 and its direction.
- 4-4: bank hold 12 s / travel 4 s and the push rule.
- Round lengths 4-3/4-5/4-6, and wash/return ticks (shared 2/4).
- Recipe sets for 4-4 potato, 4-5 and 4-6 (candidates).

## Fubuki checks (after the dependencies merge)
- Campaign: story-4-3..4-6 launch with the stated round lengths.
- 4-3: chefs and dropped ingredients ride the belt ring; bridges crossable; the chasm stops throws.
- 4-4: banks slide south↔north with their plates; chefs pushed clear; bridges crossable; the river eats throws.
- 4-5/4-6: full sushi / burger loops.
- All four:
  - serve → dirty return → wash → reuse;
  - 1–4 chefs spawn on authored spots;
  - pause freezes belts and banks; retry and exit reset.

Not run: tests, typecheck, lint, build, browser.
