# Stage 36 · Story 4-5 Scene Visual & Asset Handoff Report

- **Status**: `구현 완료 / 검증 대기`
- **Task / Dispatch**: `task_7ecfeec21d5a` (`ctx_eb43fdd24971`)
- **Owner**: Gemini (Story 4-5 Level Visual Worker)
- **Date**: 2026-11-19
- **Verification**: Not run (`tsc`, tests, lint, build, browser QA, commits, and online lookups omitted per constraints).
- **Reporting Note**: `orca orchestration send` requires interactive approval outside sandbox; completion and paths are reported via this file as instructed.

---

## 1. Completed Paths (Only Two Files)

1. `src/visual/levels/Story45KitchenVisual.ts`
2. `ops/dispatch/2026-11-18-stage36/gemini-story45-visual-result.md`

No files outside these two paths were edited. Release-era fallbacks and shared station rendering (`src/visual/kitchen/Kitchen34InteractiveScene.ts`, etc.) remain untouched.

---

## 2. Cleanup of Newly Authored Procedural Appearance

Removed all newly authored Three.js primitive appearance and bespoke replacement hooks from `src/visual/levels/Story45KitchenVisual.ts`:
- Removed procedural `BoxGeometry` / `CylinderGeometry` / `ConeGeometry` / `PlaneGeometry` / `CircleGeometry` / `MeshStandardMaterial` / `CanvasTexture` constructions:
  - Procedural fallback station bodies, cutting boards, sink water, burners, serving hatches, return pads, and crate badge boxes.
  - Procedural floor deck box, `CanvasTexture` checkered tiles, luminous blue/lavender bay planes, and center spine purple/blue pads.
  - Procedural crimson walls, coping trims, south roof curb, NW rack + 3 red cylinder canisters, corner box/cylinder bamboo planters, square hibachi fire braziers + flame cones, `"NEGI SUSHI"` `CanvasTexture` neon signs, and exterior table/cushion boxes.
- Removed Fubuki replacement/fallback hook options (`environmentGlbUrl`, `setShowFallbackStations`, `syncCrateColors`) so new model production and replacement hooks remain exclusively owned by Fubuki. Retained optional `readonly showFallbackStations?: boolean` in `Story45KitchenVisualOptions` strictly as a no-op caller-compatibility field for `Kitchen34InteractiveScene.ts` (`new Story45KitchenVisual({ showFallbackStations: false, stationLibrary: null })`).

---

## 3. Reused Shipped Assets & Shared Station Rendering

### A. Existing Environment GLB Reuse (`/assets/astra/restaurant-environment-v1.glb`)
Loaded asynchronously via `loadRestaurantEnvironmentAsset()` (`src/visual/levels/RestaurantEnvironmentAsset.ts`):
- **`RST_FloorPatch` (`RestaurantEnvironmentPart.floorPatch`, `2.64 x 2.64`, `y = 0`)**:
  - Tiled in a `5 x 3` grid matching `STORY45_FLOOR_RECTS_DEV.mainKitchen` (`12.6 x 8.4` DEV) at `topY = 0`.
- **`RST_BambooPot` (`RestaurantEnvironmentPart.bambooPot`, scale `0.55`)**:
  - Reused at four outer perimeter corner margins (`x = ±6.15, z = ±3.35`, strictly outside `STORY45_MOVEMENT_BOUNDS_DEV = [-6, 6] x [-3.9, 3.9]`) corresponding to corner bamboo planters seen in `preview-1.jpg`, `preview-2.jpg`, and `preview-3.jpg` (unmeasured DEV framing placement).
- **`RST_DiningSet` (`RestaurantEnvironmentPart.diningSet`, scale `0.78`)**:
  - Reused at exterior north patio (`[-2.8, -5.1]`, `[2.9, -5.1]`) and south-east walkway (`[7.15, 2.4]`) outside `STORY45_ROOM_BOUNDS_DEV = [-6.3, 6.3] x [-4.2, 4.2]`, matching exterior seated dining tables observed in `preview-1..3.jpg` (unmeasured DEV framing placement).
- **Intentionally omitted shipped parts**:
  - `RST_Drain`: no floor drains visible in `preview-1..3.jpg`.
  - `RST_WallPanel` / `RST_LowRail`: visually mismatched with Story 4-5 stepped crimson walls, pale coping trim, and south terracotta roof border (wall extents are exposed instead as neutral `wallMarkerRoot` groups).

### B. Established Shared Station Rendering & Neutral Anchors
- Consumes `STORY45_STATIONS_DEV` (`src/visual/levels/Story45KitchenCourse.ts`), `STORY45_SPAWN_POSES_DEV`, and `STORY45_WALL_COLLISION_BOXES_DEV` (`src/visual/levels/Story45KitchenLayout.ts`).
- When an optional `Kitchen34AssetLibrary` (`build/submissions/kitchen34/1/equipment.glb`) is supplied via `options.stationLibrary` or `attachStationLibrary(library)`, reuses `library.createEquipment(spec.equipmentKey)` scaled to `STORY45_GRID_STEP_DEV` (`0.7`) across all 16 station placements (`crate`, `serving`, `counter`, `hob`, `chopping_board`, `sink`, `return`).
- When `stationLibrary` is `null`, keeps neutral empty `THREE.Group` anchors (`stationAnchorRoot` / `fx_anchor_<stationId>`) so the central scene (`Kitchen34InteractiveScene`) can attach shared equipment or preserve release-era fallbacks externally.
- Also notes shipped sushi-relevant prop assets available elsewhere for downstream runtime wiring (not spawned statically by this visual):
  - `build/submissions/kitchen34/1/ingredients.glb`: `fish`
  - `build/submissions/story-1-6/1/props.glb`: `nori`, `rice_raw`, `cooked_rice`, `cucumber_whole`, `cucumber_chopped`, `sushi_cucumber`, `dirty_plate`

---

## 4. Exported Anchors & Public Interface (`Story45KitchenVisual.ts`)

- **Types**: `Story45EnvLoadStatus` (`'loading' | 'loaded' | 'failed' | 'disposed' | 'disabled'`), `Story45KitchenVisualOptions`, `Story45KitchenVisualState`
- **Public Groups**: `root`, `environmentGroup`, `stationAnchorRoot`, `spawnAnchorRoot`, `wallMarkerRoot`
- **Methods**:
  - `mount(parent: THREE.Object3D): void`
  - `activate(active?: boolean): void`
  - `setStory45CourseActive(active: boolean): void`
  - `isCourseActive(): boolean`
  - `getEnvironmentLoadStatus(): Story45EnvLoadStatus`
  - `attachStationLibrary(library: Kitchen34AssetLibrary | null): void`
  - `mountStations(stations?: readonly Kitchen34StationPlacement[]): void`
  - `getStationAnchor(stationId: string): THREE.Group | null`
  - `getStationWorkAnchor(stationId: string): THREE.Group | null`
  - `getSpawnAnchor(spawnId: string): THREE.Group | null`
  - `getWallMarker(wallId: string): THREE.Group | null`
  - `update(elapsedSeconds: number, state?: Partial<Story45KitchenVisualState>): void`
  - `dispose(): void` (idempotent; detaches instances before disposing owned `restaurantAsset`, clears all maps/groups, leaves shared `Kitchen34AssetLibrary` intact)

---

## 5. Missing Story 4-5 Models & Replacement Work Deferred to Fubuki

Source still pack inspected: `work/references/base-story-4-5-y-97beWSP0Q/SOURCE.md` with `preview-1.jpg` (`02:43`, score `256`), `preview-2.jpg` (`02:16`, score `420`), `preview-3.jpg` (`00:43`, score `972`) (`STORY45_SOURCE_METADATA`).

| Deferred Asset / Feature | Frame Evidence | Existing Repo Asset Gap | Action for Fubuki |
|---|---|---|---|
| **Illuminated blue/lavender floor bays & center spine pads** (two L-shaped glowing tiled bays with cobalt trim, central purple square pad, blue circular floor disc) | Visible inside main kitchen on all three frames (`preview-1.jpg`, `preview-2.jpg`, `preview-3.jpg`) | `restaurant-environment-v1.glb` (`RST_FloorPatch`) provides only dark grey/warm stone tiles | Model Story 4-5 floor bay tiles & center decals (and verify if central purple/blue pads are static decals vs switches) |
| **`"NEGI SUSHI"` blue neon signs** (north overhead recessed alcove sign + angled east perimeter wall sign; partial pink neon glow visible bottom-left behind HUD) | Clear in `preview-1.jpg`, `preview-2.jpg`, `preview-3.jpg` at north center alcove & right wall | `restaurant-environment-v1.glb` has no signage; `build/submissions/story-1-6/1/restaurant.glb` `restaurant_scenery` is hardcoded to Story 1-6 `"SUSHI"` geometry | Model `"NEGI SUSHI"` neon signage & alcove trim in Blender + GLB hookup |
| **West & East square orange-red hibachi fire braziers** (open flame pits flanking left & right outer kitchen sides) | Visible on left & right kitchen flanks in `preview-1.jpg`, `preview-2.jpg`, `preview-3.jpg` | No square hibachi pit asset exists in `restaurant-environment-v1.glb`, `equipment.glb`, or `appliances.glb` | Model square hibachi brazier + flame FX hook |
| **Stepped crimson perimeter walls, pale bevelled coping, and south terracotta tiled roof curb** | Frame perimeter across all three stills (`preview-1..3.jpg`) | `RST_WallPanel` (cream plaster/honey wood) & `RST_LowRail` do not match Story 4-5 Sushi City architecture | Model Story 4-5 stepped wall enclosure & foreground tiled eave |
| **NW wall three-canister rack & west exterior purple banner / corridor doorway** | Upper-left kitchen turn & left outer corridor in `preview-1..3.jpg` | Absent from `props.glb`, `appliances.glb`, and `restaurant-environment-v1.glb` | Model prop cluster or confirm purely decorative perimeter status |
| **Story 4-5 shrimp / sushi dish & hot-fixture / dishwashing distinction** | South middle crate icon (`shrimp` candidate), west/east hot fixtures (with green/orange gauges in `preview-3.jpg`), east sink vs return | `shrimp`, `sushi_fish`, `sushi_mixed`, `sashimi_fish` are absent from `kitchen34/1/ingredients.glb`, `story-1-6/1/props.glb`, and `kitchen-dlc/1/dlc-ingredients-manifest.json` | Confirm station/appliance visual identities and author any missing Sushi ingredients/dishes |
| **Bespoke trough bamboo planters (optional upgrade)** | Inner NW/NE/SW/SE perimeter corner planters in `preview-1..3.jpg` | Currently reusing existing `RST_BambooPot` from `restaurant-environment-v1.glb` | Replace with Story 4-5 rectangular/square bamboo troughs if desired |

### Requested Additional Reference Images (Because `preview-1..3.jpg` are 480x360 mid-round frames with HUD occlusion)
1. **720p+ clean `READY` opening frame** showing unobscured crate icons (especially south-center crate and upper-left HUD-covered corner under order tickets), exact west/east hot appliances, and east sink vs dirty-plate return slot.
2. **Sequence showing central spine purple square & blue circular floor pads** (idle vs stepped-on or active state) to confirm whether they are decorative floor tiles or interactive floor mechanics.
3. **Framing shot of west/SW outer walkway** behind the HUD coin counter (`preview-1..3.jpg` bottom-left pink neon reflection).
