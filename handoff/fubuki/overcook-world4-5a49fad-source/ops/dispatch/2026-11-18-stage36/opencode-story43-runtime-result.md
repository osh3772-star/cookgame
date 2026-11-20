# OpenCode — Story 4-3 conveyor runtime (implemented / verification pending)

## Files
- `src/visual/levels/Story43ConveyorRuntime.ts` (new)
- `ops/dispatch/2026-11-18-stage36/opencode-story43-runtime-result.md` (new)

No shared controller, scene, simulation, or catalog file was edited. The existing Stage36 course-data files were consumed as-is and were not modified for this runtime task. The runtime is standalone and not yet wired into `Kitchen34PlayController`.

## What it does
`Story43ConveyorRuntime` consumes the existing Story 4-3 course data:

- `STORY43_CONVEYOR_SEGMENTS_DEV` / `STORY43_FLOOR_BELTS_DEV` for the clockwise north, east, south, and west belt segments
- `STORY43_COLLISION_BOXES_DEV` for station and chasm collision
- `STORY43_MOVEMENT_BOUNDS_DEV` for room clamping
- `isStory43CourseWalkable` for the floor/bridge walkability query
- `STORY43_BELT_SPEED_DEV` for the unmeasured DEV belt speed

It composes the existing `FloorConveyorMotion` system rather than adding a second belt engine. That gives the same substep movement, chef/body collision resolution, floor-item collision, and yaw preservation used by Story 1-4.

This is a gameplay-only runtime. It contains no Blender source, GLB creation, AssetLoader hookup, Three.js procedural models, materials, textures, or generated images. Belt travel and bounds are exposed only as motion data for the asset owner.

## Asset ownership and inventory
- Blender, GLB creation, model AssetLoader/visual hookup, and asset QA belong to Fubuki.
- Existing asset families available in the repo, not consumed by this runtime:
  - `public/assets/sets/pilot-e-m-v0.1/kitchen.glb`
  - `public/assets/sets/pilot-e-m-v0.1/props.glb`
  - `public/assets/sets/proxy-v0.1/kitchen.glb`
  - `public/assets/sets/proxy-v0.1/props.glb`
  - `public/assets/astra/restaurant-environment-v1.glb`
  - `public/assets/story-1-6/dlc-ingredients.glb`
  - `public/assets/story-1-6/dlc-vessels.glb`
- No Story 4-3-specific GLB, Blender source, asset manifest, or AssetLoader was found in the repo.
- Existing reference material is limited to `work/references/base-story-4-3-FiAP8AeMKrg/` and the supplemental map/article crops listed in the course report. No AI-generated images or new procedural appearance models were created.

## Importable API
- `Story43ConveyorRuntime`
- `Story43ConveyorRuntimeOptions`
- `Story43ConveyorStepResult`
- `Story43ConveyorChefPose`
- `Story43ConveyorFloorItemPose`
- `STORY43_CONVEYOR_SPEED_DEV`
- `STORY43_CONVEYOR_RUNTIME_SPEED_STATUS_DEV`
- `STORY43_CONVEYOR_RUNTIME_STATUS_DEV`
- `STORY43_CONVEYOR_RUNTIME_CONFIG_DEV`

### Runtime methods
- `new Story43ConveyorRuntime(options?)`
- `step(dtSec, chefs, floorItems)` → `Story43ConveyorStepResult`
- `pause()`
- `resume()`
- `setPaused(paused)`
- `reset()`
- `get elapsedSeconds`
- `get isPaused`
- `get courseId`
- `getBelts()`
- `getColliders()`
- `getMovementBounds()`
- `getTravelRecord()`
- `sampleBeltAt(x, z)`
- `sampleVelocityAt(x, z)`
- `isWalkable(x, z)`

### Step result
- `elapsedSeconds`
- `paused`
- `travel`: signed per-belt visual travel for rendering
- `movedChefs`: chefs displaced by a belt, with yaw unchanged
- `movedFloorItems`: loose floor entities displaced by a belt

## Gameplay behavior
- All chefs passed to `step` are sampled at their current XZ. Any chef whose center is on a belt is moved in that belt’s velocity direction.
- Movement is resolved in `<= 0.12`-unit substeps against `STORY43_COLLISION_BOXES_DEV`, movement bounds, and other chef bodies.
- Chef yaw is preserved; the host should apply `movedChefs` as an external carry override, not as a new facing direction.
- Loose items passed to `step` are moved only while their center is on a belt. They stop at obstacles, bounds, or where the belt ends.
- The runtime does not remove, consume, trash, or re-own items. The host applies `movedFloorItems` to the existing floor-item/ingredient-flight positions.
- Floor items should be limited to stable `WORLD` items; ignore in-flight or platform-owned entities until they settle.
- `pause()` freezes carrying and belt travel. `step(0, ...)` also freezes. `reset()` clears elapsed time and travel, and unpauses.
- No hidden simulation actor is required because this runtime does not move station-owned entities or create belt slot stations.

## Speed and evidence
- Authored speed: `STORY43_CONVEYOR_SPEED_DEV = 0.65` units/second, sourced from `STORY43_BELT_SPEED_DEV`.
- Speed is explicitly unmeasured DEV. Exact retail speed, belt direction, tile extents, and chef/item transport behavior are not verified.
- The clockwise ring direction and north/south bridge crossings come from the Stage36 course data and remain DEV.

## Integration notes
1. Create one runtime per active Story 4-3 course start.
2. Call `step(dtSec, chefs, floorItems)` once per simulation tick after host chef movement. Do not call it with render-only delta time.
3. Apply `step.movedChefs` to the host chef pose map and send the same poses through the existing rider-pose override path so camera/visual interpolation follows.
4. Apply `step.movedFloorItems` to the item positions used by `ingredientFlight`; set both world and local XZ when the host uses a floor-local source.
5. Hand off `step.travel` plus the belt bounds/velocities to the Fubuki-owned visual/asset layer; this runtime creates no meshes or belt appearance.
6. Pause with `pause()` or by passing `dtSec <= 0`; call `resume()` before the next unpaused tick.
7. Call `reset()` on retry/course switch. It resets belt travel and the runtime clock; the host must still restore chef and item positions.
8. `getColliders()` includes the central chasm and every station collider. Do not add a second chasm collider.
9. The runtime does not register stations, recipes, spawns, or visuals. Use the Stage36 course preset data for those.

## Missing references for Fubuki
- Orthographic top/front/side reference of the conveyor ring, bridge crossings, and corner transitions.
- Close reference for belt surface, side rails, bridge thickness, height transitions, and any direction markers.
- Close reference for the central chasm edge, depth treatment, and any safety lip/rail.
- Station close-ups and pivot/scale reference for serving, sink, hobs, boards, counters, crates, plates, pans, plate return, trash, and extinguisher.
- Material reference for the blue belt, metal counters, kitchen floor, and chasm.
- Confirmation of which existing base-kitchen/props assets are approved for Story 4-3 reuse, plus their model pivots and scale conventions.
- Multi-angle camera/lighting references and any missing food/prop views.
- Any Story 4-3-specific Blender/GLB files or asset manifests that were not present in this checkout.

## Known gaps / unverified
- Exact belt speed, direction, tile count, and chef/item transport behavior are DEV and unmeasured.
- No Story 4-3-specific visual assets or AssetLoader exist in this checkout; Fubuki owns all replacement assets and hookup.
- No tests, typecheck, lint, build, browser, or QA was run by OpenCode.
- The runtime is not integrated into the shared controller.
- No online work was performed.
- Status is implemented / verification pending.

## 2026-11-19 — Runtime clock rename (implemented / verification pending)
- `src/visual/levels/Story43ConveyorRuntime.ts`: the private field and the public getter were both named `elapsedSeconds`. The private clock is now `elapsedClockSeconds`; `reset()`, the paused early-return in `step()`, the `+= dtSec` accumulation, and the final `Story43ConveyorStepResult.elapsedSeconds` value all read and write that one backing clock.
- The public `get elapsedSeconds` getter and the `Story43ConveyorStepResult.elapsedSeconds` field are unchanged, so the API the campaign controller consumes is preserved. No other file was edited.
- No tests, typecheck, lint, build, browser, art, or online work was run; no commit was made. Verification is pending.
