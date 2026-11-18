# OpenCode — Night of the Hangry Horde Story 1-1 course data (implemented / verification pending)

## Files
- `src/visual/levels/HangryHorde11KitchenLayout.ts`
- `src/visual/levels/HangryHorde11KitchenCourse.ts`
- `ops/dispatch/2026-11-18-stage35/opencode-horde11-course-result.md`

No shared controller, simulation, prep-station, or Opus soup-runtime file was edited.

## Contract mapping
- Prep device is now a normal `chopping_board` station in `HANGRY_HORDE11_STATIONS`, with its own stable ID `horde11_prep_button`.
- Its interaction contract is `placeHeldOnStation` → `workOnBoard` → `pickupEntity`; the OMH visual mirrors `workOnBoard` and never creates an item.
- Pot stations are `hob` entries with `initialContainer: { kind: 'pot' }` and `pot_1` / `pot_2`.
- Four crates exist: potato, onion, carrot, leek.
- Two clean-bowl counters exist as plate-container fallbacks.
- A serving hatch and a dirty-bowl return are authored; both are inferred from the concept.
- `HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV` is composed with Opus `horde11SoupPolicyPatch(...)` using the course recipe candidates and DEV pot capacity/boil ticks.

## Importable API
### Layout
- `HANGRY_HORDE11_COURSE_ID = 'course_dlc_hangry_horde_1_1_soup'`
- `HANGRY_HORDE11_PREP_STATION_ID = 'horde11_prep_button'`
- `HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV`
- `HANGRY_HORDE11_PREP_INTERACTION_CONTRACT`
- `HANGRY_HORDE11_RECIPE_CANDIDATES`
- `HANGRY_HORDE11_RECIPE_IDS`
- `HANGRY_HORDE11_INITIAL_ORDER_RECIPE_IDS`
- `HANGRY_HORDE11_STATION_IDS`
- `HANGRY_HORDE11_FLOOR_RECTS_DEV`
- `HANGRY_HORDE11_WALKABLE_RECTS_DEV`
- `isHangryHorde11PositionWalkable(x, z)`
- `HANGRY_HORDE11_COURSE_PRESET_FRAGMENT_DEV`
- `HANGRY_HORDE11_SOURCE_METADATA`

### Course
- `HANGRY_HORDE11_STATIONS: readonly Kitchen34StationPlacement[]`
- `HANGRY_HORDE11_STATION_SPECS_DEV`
- `HANGRY_HORDE11_STATION_COLLIDERS_DEV`
- `HANGRY_HORDE11_COLLIDERS_DEV`
- `HANGRY_HORDE11_PREP_STATION_PLACEMENT_DEV` (same placement as the prep station)
- `HANGRY_HORDE11_PREP_STATION_MOUNT_DEV`
- `HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV`
- `HANGRY_HORDE11_DOUBLE_SPAN_MODELS_DEV`
- `HANGRY_HORDE11_SPAWN_POSES_DEV`
- `getHangryHorde11SpawnPose(actorId)`
- `HANGRY_HORDE11_COURSE_METADATA`

## Policy composition
`HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV` was built as:

```ts
horde11SoupPolicyPatch(
  HANGRY_HORDE11_RECIPE_CANDIDATES,
  HORDE11_SOUP_POT_CAPACITY_DEV,
  HORDE11_SOUP_BOIL_TICKS_DEV
)
```

This yields:
- `extraRecipes`: the two source-backed combos
  - `horde.soup.onion_potato_carrot`
  - `horde.soup.onion_potato_leek`
- `activeRecipeIds`: those same two IDs
- `containerCapacity.pot = 3`
- `processDurationsTicks.boil = 6`

The runtime must receive the same recipe set, e.g.:

```ts
new HangryHorde11SoupRuntime(simulation, {
  recipes: HANGRY_HORDE11_RECIPE_CANDIDATES
});
```

Opus’s default `HORDE11_SOUP_RECIPES_DEV` is a different DEV set (three of one vegetable). The course intentionally uses the two source-backed combinations above. If the shared controller chooses the Opus defaults instead, update both the patch call and the runtime call together.

## Coordinate schema
- World axes: `+X` east/right, `+Z` south/forward, `+Y` up; floor top is `Y = 0`.
- Units are world units. Station rotation is radians.
- Floor: `12.6 × 7.0`, centered at the origin.
- Movement bounds: `X [-6.0, 6.0]`, `Z [-3.2, 3.2]`.
- View bounds: `X [-7.2, 7.2]`, `Z [-5.2, 5.2]`.
- All station coordinates are the station center unless stated otherwise.
- Collider extents are full half-extents around the station center.

### Stations

| ID | simKind | position (x,z) | rotationY | collider half (x,z) | work Y | special |
|---|---|---:|---:|---:|---:|---|
| `horde11_prep_button` | `chopping_board` | `(0, -2.1)` | `0` | `(1.4, 0.6)` | `0.84` | prep station; `workOnBoard` contract |
| `horde11_crate_potato` | `ingredient_crate` | `(-4.9, -2.1)` | `0` | `(0.6, 0.6)` | `0.8` | `defaultCrateIngredientId: 'potato'` |
| `horde11_crate_onion` | `ingredient_crate` | `(-3.6, -2.1)` | `0` | `(0.6, 0.6)` | `0.8` | `defaultCrateIngredientId: 'onion'` |
| `horde11_crate_carrot` | `ingredient_crate` | `(-4.9, -0.8)` | `0` | `(0.6, 0.6)` | `0.8` | `defaultCrateIngredientId: 'carrot'` |
| `horde11_crate_leek` | `ingredient_crate` | `(-3.6, -0.8)` | `0` | `(0.6, 0.6)` | `0.8` | `defaultCrateIngredientId: 'leek'` |
| `horde11_soup_hob_1` | `hob` | `(2.45, -2.1)` | `0` | `(0.6, 0.6)` | `0.864` | `initialContainer: pot_1 / pot` |
| `horde11_soup_hob_2` | `hob` | `(3.75, -2.1)` | `0` | `(0.6, 0.6)` | `0.864` | `initialContainer: pot_2 / pot` |
| `horde11_clean_bowl_1` | `counter` | `(-1.4, 1.4)` | `0` | `(0.35, 0.35)` | `0.8` | `initialContainer: plate_1 / plate` |
| `horde11_clean_bowl_2` | `counter` | `(-0.7, 1.4)` | `0` | `(0.35, 0.35)` | `0.8` | `initialContainer: plate_2 / plate` |
| `horde11_dirty_bowl_return` | `return_station` | `(-2.1, 1.4)` | `0` | `(0.35, 0.35)` | `0.84` | inferred |
| `horde11_sink` | `sink` | `(2.1, 1.4)` | `0` | `(0.35, 0.35)` | `0.84` | authored from visible sink |
| `horde11_serving_hatch` | `serving_station` | `(0, 3.15)` | `π` | `(0.7, 0.35)` | `0.869` | inferred south archway; double-span model |

### South table
- `HANGRY_HORDE11_SOUTH_TABLE_DEV`: center `(0, 1.4)`, width `5.6`, depth `1.0`, top `Y = 0.8`.
- Its collider is `X [-2.8, 2.8]`, `Z [0.9, 1.9]`.
- Clean-bowl, return, and sink stations sit on this table.
- The prep station is not on the south table; it is on the north prep row.

### Spawns
| ID | position | yaw |
|---|---|---|
| `horde11_spawn_1` | `(-1.4, 0, 2.45)` | `π` |
| `horde11_spawn_2` | `(1.4, 0, 2.45)` | `π` |
| `horde11_spawn_3` | `(-2.8, 0, 2.45)` | `π` |
| `horde11_spawn_4` | `(2.8, 0, 2.45)` | `π` |

## Integration notes
1. Use `HANGRY_HORDE11_STATIONS` for all station placement, including prep. Do not add the prep collider separately; it is already included in `HANGRY_HORDE11_STATION_COLLIDERS_DEV` and `HANGRY_HORDE11_COLLIDERS_DEV`.
2. Mount `HangryHorde11PrepStation` by `horde11_prep_button`; map `placeHeldOnStation` → `loadRawVegetable`, `workOnBoard` → `pressButton`, `pickupEntity` → `takePrepared`. The returned `FoodNode` is display-only.
3. Compose the course simulation policy with `HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV`, preserving the course’s other policy fields.
4. Use `HANGRY_HORDE11_COURSE_METADATA.soupPolicyPatchDev` and `.soupRuntimeRecipesDev` as the single source for the patch/runtime pairing.
5. Clean bowls are plate fallbacks because `VesselKind` has no bowl. Do not treat the visual bowl label as a new vessel kind without engine work.

## Known gaps / unverified
- Serving hatch role is inferred from the south archway; the exact serving window and geometry are unverified.
- The dirty-return station is inferred; no dirty-return route or frame evidence was available.
- No trash station is authored; no trash bin is visible in the concept.
- Clean-bowl stack size, dirty return path, wash timing, pot capacity, boil duration, order count/weights/timing, score, and tips are DEV/unmeasured.
- Leek classification remains unconfirmed.
- The two source-backed recipe combinations are not present in the global catalog; they are supplied through `extraRecipes`.
- No tests, typecheck, lint, build, browser, or other verification was run, per instructions. Status is implemented / verification pending.
