# OpenCode — Story 4-3 conveyor burger course data (implemented / verification pending)

## Files
- `src/visual/levels/Story43KitchenLayout.ts`
- `src/visual/levels/Story43KitchenCourse.ts`
- `ops/dispatch/2026-11-18-stage36/opencode-story43-course-result.md`

No shared controller, simulation, prep-station, scene, catalog, campaign, or engine file was edited. The new files are currently standalone and are not registered in any course catalog.

## Source and confidence
Primary reference: `work/references/base-story-4-3-FiAP8AeMKrg/` (`SOURCE.md`, `preview-1.jpg` through `preview-3.jpg`). Supplemental high-resolution material was used only to disambiguate equipment:

- `https://overcooked.greeny.dev/assets/images/overcooked-2/story/4-3.png`
- `https://coublood.hatenablog.com/entry/2020/07/23/180000`
- temporary crops under `C:/Users/eric5/AppData/Local/Temp/opencode/story43`

| Confidence | Evidence-backed content | Treatment in code |
|---|---|---|
| Visible | Burger level; bun/cheese/beef/lettuce crates; three clean plates; two pan hobs; two chopping boards; serving window; double sink; purple plate-return pad; green-framed bin; red cylinder candidate | Station labels, roles, and visible/inferred status strings |
| Inferred / DEV | Side layout, unused counters, return requiring washing, extinguisher role, title, 240-second round, opening order pair | Explicitly named `*_DEV` and described as authored |
| Unmeasured | Exact tile counts, conveyor direction/speed/item transport, spawn coordinates/yaw, player-count spawn slots, order queue/weights, score/tips/wash timing | Not presented as retail-exact |

The source page path is `/2p`, while the on-disk gameplay stills appear to show four chefs. Player-count-specific mapping is therefore not asserted.

## Contract mapping
- Stations use the existing `Kitchen34StationPlacement` shape: `stationId`, `labelKo`, `simKind`, `equipmentKey`, `position`, `workPoint`, `rotationY`, and optional crate/container fields.
- Collision uses `StaticBoxXZ` and contains all 26 station colliders plus the central chasm collider.
- Conveyor belts use the `Story14FloorBeltDefinition` structural shape: bounds plus `velocityX` / `velocityZ`.
- The serving window and sink are double-span stations; their colliders and model spans are larger than ordinary counters.
- The purple plate return is a `return_station`; the green bin is a `trash_bin`; the red extinguisher stand is a non-functional `counter` placeholder.
- `STORY43_WASHING_POLICY_DEV` expresses a DEV “dirty return requires wash” policy. No runtime wash controller was added.
- `STORY43_COURSE_PRESET_FRAGMENT_DEV` is a data fragment, not a registered course definition.
- Recipe IDs match the existing burger IDs used by Story 3-4. Confirm global catalog availability at integration time.

## Importable API
### Layout
- `STORY43_COURSE_ID = 'course_story_4_3_conveyor_burger'`
- `STORY43_RECIPE_IDS`
- `STORY43_OBSERVED_ORDER_RECIPE_IDS`
- `STORY43_INITIAL_ORDER_RECIPE_IDS_DEV`
- `STORY43_CRATE_INGREDIENTS`
- `STORY43_INITIAL_CONTAINER_IDS_DEV`
- `STORY43_INITIAL_PLATE_COUNT`
- `STORY43_INITIAL_PAN_COUNT`
- `STORY43_ROUND_DURATION_SECONDS_DEV`
- `STORY43_REQUIRES_WASH_ON_RETURN`
- `STORY43_WASH_DURATION_TICKS_DEV`
- `STORY43_RETURN_DELAY_TICKS_DEV`
- `STORY43_PLATE_RETURN_MODE`
- `STORY43_STATION_IDS`
- `STORY43_STATION_HALF_GRID_DEV`
- `STORY43_GRID_STEP_DEV`
- `STORY43_STATION_MODEL_TARGET_XZ_DEV`
- `STORY43_FLOOR_TOP_Y_DEV`
- `STORY43_BELT_SPEED_DEV`
- `STORY43_LEFT_KITCHEN_FLOOR_DEV`
- `STORY43_RIGHT_KITCHEN_FLOOR_DEV`
- `STORY43_NORTH_BRIDGE_DEV`
- `STORY43_SOUTH_BRIDGE_DEV`
- `STORY43_FLOOR_RECTS_DEV`
- `STORY43_WALKABLE_RECTS_DEV`
- `STORY43_CHASM_DEV`
- `STORY43_MOVEMENT_BOUNDS_DEV`
- `STORY43_THROW_BOUNDS_DEV`
- `STORY43_VIEW_BOUNDS_DEV`
- `STORY43_CONVEYOR_SEGMENTS_DEV`
- `STORY43_FLOOR_BELTS_DEV`
- `STORY43_CONVEYOR_POLICY_DEV`
- `STORY43_SOURCE_METADATA`
- `STORY43_GEOMETRY_STATUS`
- `STORY43_STATION_STATUS`
- `STORY43_RECIPE_STATUS`
- `STORY43_ROUTE_STATUS`
- `STORY43_RETURN_STATUS`
- `STORY43_SPAWN_STATUS`
- `STORY43_TIMER_STATUS`

### Course
- `STORY43_COURSE_TITLE_KO`
- `STORY43_STATIONS: readonly Kitchen34StationPlacement[]`
- `STORY43_STATION_SPECS_DEV`
- `STORY43_DOUBLE_SPAN_STATION_HALF_XZ_DEV`
- `STORY43_DOUBLE_SPAN_MODELS_DEV`
- `STORY43_STATION_COLLISION_BOXES_DEV`
- `STORY43_CHASM_COLLIDER_DEV`
- `STORY43_COLLISION_BOXES_DEV`
- `isStory43CourseWalkable(x, z)`
- `STORY43_SPAWN_POSES_DEV`
- `getStory43SpawnForIndex(index)`
- `getStory43CourseSpawnPose(actorId)`
- `STORY43_EXTINGUISHER_STAND_XZ_DEV`
- `STORY43_EXT_SLOT_DEV`
- `STORY43_WASHING_POLICY_DEV`
- `STORY43_TIMER_POLICY_DEV`
- `STORY43_INITIAL_ORDER_STATUS`
- `STORY43_PLATE_STACKS_DEV`
- `STORY43_COURSE_METADATA`
- `STORY43_COURSE_PRESET_FRAGMENT_DEV`

## Coordinate schema
- World axes: `+X` east/right, `+Z` south/forward, `+Y` up.
- Floor top: `Y = 0`.
- Units are world units; station rotation is radians.
- Station coordinates are station centers; collider extents are full half-extents around the center.
- All values are authored DEV unless explicitly marked visible.

### Room geometry
| ID | kind | center (x,z) | size (width × depth) | extents |
|---|---|---:|---:|---|
| `s43_left_kitchen_floor` | `left_kitchen` | `(-2.8, 0)` | `7.0 × 5.6` | `X [-6.3, 0.7]`, `Z [-2.8, 2.8]` |
| `s43_right_kitchen_floor` | `right_kitchen` | `(4.2, 0)` | `4.2 × 5.6` | `X [2.1, 6.3]`, `Z [-2.8, 2.8]` |
| `s43_north_conveyor_bridge` | `conveyor_bridge` | `(1.4, -2.45)` | `1.4 × 0.7` | `X [0.7, 2.1]`, `Z [-2.8, -2.1]` |
| `s43_south_conveyor_bridge` | `conveyor_bridge` | `(1.4, 2.45)` | `1.4 × 0.7` | `X [0.7, 2.1]`, `Z [2.1, 2.8]` |

- Central chasm: `X [0.7, 2.1]`, `Z [-2.1, 2.1]`. It is included as a collision box and is excluded from walkable rectangles.
- Movement bounds: `X [-6.3, 6.3]`, `Z [-2.8, 2.8]`.
- Throw bounds are the same as movement bounds.
- View bounds: `X [-7.5, 7.5]`, `Y [-1.6, 3.2]`, `Z [-4.2, 4.2]`.

## Recipes and initial state
- Recipe IDs: `base.burger.basic`, `base.burger.cheese`, `base.burger.cheese_lettuce`.
- Observed order tickets include those three variants.
- Authored opening order queue: two `base.burger.basic` tickets (`STORY43_INITIAL_ORDER_RECIPE_IDS_DEV`).
- Crate ingredients: `burger_bun`, `cheese`, `beef`, `lettuce`.
- Initial container identities: `plate_1`, `plate_2`, `plate_3`, `pan_1`, `pan_2`.
- Initial counts: 3 plates, 2 pans.
- Round duration: `240` seconds DEV.
- Exact initial queue, recipe weights, and score/tip values are unmeasured.

## Stations

| ID | simKind | position (x,z) | rotationY | collider half (x,z) | special |
|---|---|---:|---:|---:|---|
| `s43_serving` | `serving_station` | `(-5.25, -0.7)` | `π/2` | `(0.35, 0.7)` | visible serving window; double-span model |
| `s43_crate_bun` | `ingredient_crate` | `(-4.9, -1.75)` | `0` | `(0.35, 0.35)` | visible bun crate; `defaultCrateIngredientId: 'burger_bun'` |
| `s43_crate_cheese` | `ingredient_crate` | `(-4.2, -1.75)` | `0` | `(0.35, 0.35)` | visible cheese crate; `defaultCrateIngredientId: 'cheese'` |
| `s43_plate_1` | `counter` | `(-3.5, -1.75)` | `0` | `(0.35, 0.35)` | visible plate; `initialContainer: plate_1` |
| `s43_plate_2` | `counter` | `(-2.8, -1.75)` | `0` | `(0.35, 0.35)` | visible plate; `initialContainer: plate_2` |
| `s43_plate_3` | `counter` | `(-2.1, -1.75)` | `0` | `(0.35, 0.35)` | visible plate; `initialContainer: plate_3` |
| `s43_north_counter_1` | `counter` | `(-1.4, -1.75)` | `0` | `(0.35, 0.35)` | DEV empty counter |
| `s43_north_counter_2` | `counter` | `(-0.7, -1.75)` | `0` | `(0.35, 0.35)` | DEV empty counter |
| `s43_crate_beef` | `ingredient_crate` | `(-4.9, 1.75)` | `π` | `(0.35, 0.35)` | visible beef crate; `defaultCrateIngredientId: 'beef'` |
| `s43_crate_lettuce` | `ingredient_crate` | `(-4.2, 1.75)` | `π` | `(0.35, 0.35)` | visible lettuce crate; `defaultCrateIngredientId: 'lettuce'` |
| `s43_south_counter_1` | `counter` | `(-3.5, 1.75)` | `π` | `(0.35, 0.35)` | DEV empty counter |
| `s43_sink` | `sink` | `(-2.45, 1.75)` | `π` | `(0.7, 0.35)` | visible double sink; double-span model |
| `s43_south_counter_2` | `counter` | `(-1.4, 1.75)` | `π` | `(0.35, 0.35)` | DEV empty counter |
| `s43_south_counter_3` | `counter` | `(-0.7, 1.75)` | `π` | `(0.35, 0.35)` | DEV empty counter |
| `s43_hob_1` | `hob` | `(-0.35, 1.05)` | `π` | `(0.35, 0.35)` | visible pan hob; `initialContainer: pan_1` |
| `s43_hob_2` | `hob` | `(0.35, 1.05)` | `π` | `(0.35, 0.35)` | visible pan hob; `initialContainer: pan_2` |
| `s43_board_1` | `chopping_board` | `(2.45, -1.4)` | `π/2` | `(0.35, 0.35)` | visible right-bank board |
| `s43_right_west_counter_1` | `counter` | `(2.45, -0.7)` | `π/2` | `(0.35, 0.35)` | DEV empty counter |
| `s43_right_west_counter_2` | `counter` | `(2.45, 0)` | `π/2` | `(0.35, 0.35)` | DEV empty counter |
| `s43_right_west_counter_3` | `counter` | `(2.45, 0.7)` | `π/2` | `(0.35, 0.35)` | DEV empty counter |
| `s43_trash` | `trash_bin` | `(2.45, 1.4)` | `π/2` | `(0.35, 0.35)` | green-framed bin candidate |
| `s43_extinguisher_stand` | `counter` | `(5.25, -1.4)` | `-π/2` | `(0.35, 0.35)` | red cylinder candidate; non-functional placeholder |
| `s43_plate_return` | `return_station` | `(5.25, -0.7)` | `-π/2` | `(0.35, 0.35)` | purple return pad; DEV dirty-return/wash assumption |
| `s43_board_2` | `chopping_board` | `(5.25, 0)` | `-π/2` | `(0.35, 0.35)` | visible right-bank board |
| `s43_right_east_counter_1` | `counter` | `(5.25, 0.7)` | `-π/2` | `(0.35, 0.35)` | DEV empty counter |
| `s43_right_east_counter_2` | `counter` | `(5.25, 1.4)` | `-π/2` | `(0.35, 0.35)` | DEV empty counter |

`workY` is derived by station kind: serving `0.869`, sink `0.82`, hob `0.864`, counter and ingredient crate `0.8`, chopping board / return / trash `0.84`.

## Conveyor
| ID | order | role | bounds | velocity |
|---|---:|---|---|---|
| `s43_belt_north` | 0 | `north_crossing` | `X [-5.6, 5.6]`, `Z [-2.8, -2.1]` | `(+0.65, 0)` |
| `s43_belt_east` | 1 | `east_return` | `X [5.6, 6.3]`, `Z [-2.1, 2.1]` | `(0, +0.65)` |
| `s43_belt_south` | 2 | `south_crossing` | `X [-5.6, 5.6]`, `Z [2.1, 2.8]` | `(-0.65, 0)` |
| `s43_belt_west` | 3 | `west_return` | `X [-6.3, -5.6]`, `Z [-2.1, 2.1]` | `(0, -0.65)` |

- Authored policy: clockwise ring, `0.65` units/second, `0.7` tile width.
- `supportsChefsDev` and `supportsFloorItemsDev` are authored `true`.
- Exact tile extents, direction, speed, and item transport are unmeasured. No belt runtime or item transport was wired.

## Spawns
| ID | position (x,y,z) | yaw |
|---|---|---:|
| `s43_spawn_1` | `(-4.2, 0, -0.35)` | `0` |
| `s43_spawn_2` | `(-2.8, 0, -0.35)` | `0` |
| `s43_spawn_3` | `(3.85, 0, -0.35)` | `0` |
| `s43_spawn_4` | `(3.85, 0, 0.7)` | `π` |

`getStory43SpawnForIndex` wraps the four poses. `getStory43CourseSpawnPose` parses a trailing numeric actor ID and maps it to the same list. Exact player-count-specific spawn slots, coordinates, and yaw are DEV.

## Integration notes
1. Use `STORY43_STATIONS` directly for placement. Do not add serving, sink, crate, or container stations again.
2. Use `STORY43_COLLISION_BOXES_DEV`; it already includes station colliders and the central chasm. Do not add a second chasm collider.
3. Use `isStory43CourseWalkable` when validating movement over the left/right floors and the two conveyor bridges.
4. Use `STORY43_DOUBLE_SPAN_MODELS_DEV` when mounting the serving and sink visuals; ordinary stations use `STORY43_STATION_MODEL_TARGET_XZ_DEV`.
5. `STORY43_FLOOR_BELTS_DEV` is an alias of `STORY43_CONVEYOR_SEGMENTS_DEV`; it is data only. A runtime must opt into belt behavior.
6. `STORY43_WASHING_POLICY_DEV` is not enforcement code. If the controller does not support dirty-return wash routing, either implement it or set `STORY43_REQUIRES_WASH_ON_RETURN` to `false` and treat the return pad as clean-return.
7. `s43_extinguisher_stand` is a `counter` placeholder, not a functional extinguisher. `s43_trash` is a `trash_bin` candidate.
8. Register the course separately; `STORY43_COURSE_PRESET_FRAGMENT_DEV` is not a catalog entry.

## Known gaps / unverified
- Exact conveyor direction, speed, tile count, and chef/item transport behavior.
- Exact dirty-return versus clean-return behavior; authored wash timing is DEV.
- Exact spawn coordinates, yaw, and player-count-specific spawn slots. Player count of the reference stills is ambiguous relative to the `/2p` source path.
- Exact green-bin role; treated as trash candidate.
- Exact red-cylinder role and collision; treated as a non-functional extinguisher stand.
- Exact level title, order queue, recipe weights, score, tips, and wash timing.
- Empty counters and right-bank station counts are DEV.
- No tests, typecheck, lint, build, browser, or other verification was run by OpenCode, per instructions. Status is implemented / verification pending.
