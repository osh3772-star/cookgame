# Shared Kitchen (Kitchen34InteractiveScene) — Asset Inventory & Reference List
# H255 / 2026-11-19 — Blender handoff, priority one
# BOUNDARY (strict): NO new GLB/model generation. NO procedural Three.js models.
# NO AI images, NO new appearance authoring. Ownership: existing asset inventory + gameplay/anchors.
# Replacement modeling/QA → Fubuki only. Missing references listed below; Fubuki creates them.

## Scope
W-Stage 3A `Kitchen34InteractiveScene` — `KITCHEN34_INTERACTIVE_STATIONS` (18 stations),
`KITCHEN34_DLC_INTERACTIVE_STATIONS` (5 DLC stations). Ownership: shared-kitchen coverage only;
no duplicate model, tests, build, commits. Fubuki owns replacement modeling/QA.

## Prerequisite: inspect actual node/mesh names in GLB files

### `public/assets/sets/pilot-e-m-v0.1/kitchen.glb` (839 280 bytes, 45 nodes, 18 meshes)

Expected stage layout (counter stations across 4 walls + crates + sink + stove):

| Node name (pilot-e-m-v0.1) | simKind / equipmentKey | Handoff note |
|---|---|---|
| `batch_brass` | (decorative) | notreferenced |
| `batch_charcoal` | (decorative) | notreferenced |
| `batch_counter_side_wood` | counter | **reusable**: `k34_counter_plate_1`, `k34_counter_plate_2`, `k34_counter_staging`, `k34_counter_prep` |
| `batch_counter_top_wood` | counter | see `surface_*` above |
| `batch_crate_wood` | crate | **reusable**: `k34_crate_1` … `k34_crate_6` (only 3 crates present in GLB: N6, N7, N8) |
| `batch_cutting_board_wood` | chopping_board | see `CL2_chop_station`, `surface_CL2_chop_station` |
| `batch_floor_tile_dark` | floor | notreferenced |
| `batch_floor_tile_light` | floor | notreferenced |
| `batch_grout` | (decorative) | notreferenced |
| `batch_leaf` | (decorative) | notreferenced |
| `batch_lettuce_chopped_inner` | (prop) | notreferenced |
| `batch_lettuce_whole` | (prop) | notreferenced |
| `batch_mushroom_cap` | (prop) | notreferenced |
| `batch_mushroom_stem_slice` | (prop) | notreferenced |
| `batch_perimeter_curb` | (decorative) | notreferenced |
| `batch_stainless_metal` | (decorative) | notreferenced |
| `batch_tomato_whole` | (prop) | notreferenced |
| `batch_wall_plaster_warm` | (decorative) | notreferenced |
| `surface_CL1_counter_staging` | counter_staging | **reusable**: `k34_counter_staging` |
| `CL1_counter_staging` | (mesh wrapper) | used with above |
| `surface_CL2_chop_station` | chop | **reusable**: `k34_chop_board_1`, `k34_chop_board_2`, `k34_chop_board_3` |
| `work_point` | workPoint | **reusable**: `k34_chop_board_1/2/3` work point |
| `CL2_chop_station` | (mesh wrapper) | used with above |
| `surface_CR1_counter_empty_target` | return/counter target | **reusable**: `k34_return` |
| `CR1_counter_empty_target` | (mesh wrapper) | used with above |
| `surface_CR2_counter_plates` | counter_plates | **reusable**: `k34_counter_plate_1/2` |
| `CR2_counter_plates` | (mesh wrapper) | used with above |
| `surface_N0_corner_NW` | corner | notreferenced |
| `N0_corner_NW` | (mesh wrapper) | used with above |
| `surface_N1_counter_aux_L` | counter_aux_L | **reusable**: `k34_counter_aux_L` (if present) |
| `N1_counter_aux_L` | (mesh wrapper) | used with above |
| `surface_N2_stove_pot` | stove/hob | **reusable**: `k34_hob_1`, `k34_hob_2`, `k34_pan_hob` |
| `N2_stove_pot` | (mesh wrapper) | used with above |
| `surface_N3_counter_prep` | counter_prep | **reusable**: `k34_counter_prep` |
| `N3_counter_prep` | (mesh wrapper) | used with above |
| `surface_N4_N5_sink_double` | sink_double | **reusable**: `k34_sink` |
| `N4_N5_sink_double` | (mesh wrapper) | used with above |
| `surface_N6_crate_tomato` | crate | partial: only covers k34_crate_1/2/3 territory |
| `N6_crate_tomato` | (mesh wrapper) | used with above |
| `surface_N7_crate_lettuce` | crate | partial |
| `N7_crate_lettuce` | (mesh wrapper) | used with above |
| `surface_N8_crate_mushroom` | crate | partial |
| `N8_crate_mushroom` | (mesh wrapper) | used with above |
| `surface_N9_corner_NE` | corner | notreferenced |
| `N9_corner_NE` | (mesh wrapper) | used with above |
| 18 meshes (pull.001, plinth.002, carcass.002, drawer.001, bin_side.001, board.001, tile.003, tile.002, slab.001, calyx.001, heart.001, outer_leaf.001, cap.001, stem.001, curb_south.001, sink_bed.001, skin.001, wall_north.001) | | see above |

### `public/assets/sets/proxy-v0.1/kitchen.glb` (230 280 bytes, 74 nodes, 47 meshes)

Same station set as pilot-e-m-v0.1 but with a different (namespaced) node naming scheme:
`counter_surface__N0_corner_NW`, `N0_corner_NW`, `counter_surface__N1_counter_aux_L`, `N1_counter_aux_L`,
`counter_surface__N2_stove_pot`, `N2_stove_pot`, `counter_surface__N3_counter_prep`, `N3_counter_prep`,
`counter_surface__N4_N5_sink_double`, `N4_N5_sink_double`, `counter_surface__N6_crate_tomato`,
`N6_crate_tomato`, `counter_surface__N7_crate_lettuce`, `N7_crate_lettuce`, `counter_surface__N8_crate_mushroom`,
`N8_crate_mushroom`, `counter_surface__N9_corner_NE`, `N9_corner_NE`, `counter_surface__CL1_counter_staging`,
`CL1_counter_staging`, `counter_surface__CL2_chop_station`, `work_point__CL2_chop_station`, `CL2_chop_station`,
`counter_surface__CR1_counter_empty_target`, `CR1_counter_empty_target`, `counter_surface__CR2_counter_plates`,
`CR2_counter_plates`, `counter_surface__N0_corner_NW`, `N0_corner_NW`, `counter_surface__N1_counter_aux_L`,
`N1_counter_aux_L`, `counter_surface__N2_stove_pot`, `N2_stove_pot`, `counter_surface__N3_counter_prep`,
`N3_counter_prep`, `counter_surface__N4_N5_sink_double`, `N4_N5_sink_double`, `counter_surface__N6_crate_tomato`,
`N6_crate_tomato`, `counter_surface__N7_crate_lettuce`, `N7_crate_lettuce`, `counter_surface__N8_crate_mushroom`,
`N8_crate_mushroom`, `counter_surface__N9_corner_NE`, `N9_corner_NE`, plus 29 unnamed sibling nodes.

### `public/assets/sets/pilot-e-m-v0.1/props.glb` (65 628 bytes, 45 nodes, 15 meshes)
- Nodes: `blade`, `wood_handle`, `knife`, `cut.005`–`cut.014`, `lettuce_chopped`, `heart`, `outer_leaf`,
  `lettuce_whole`, `mushroom_chopped`, `cap`, `stem`, `mushroom_whole`, `stoneware`, `plate`,
  `enameled_pot`, `pot_ear`, `soup`, `pot`, `cut`, `cut.001`–`cut.004`, `tomato_chopped`, `calyx`, `skin`,
  `tomato_whole`.
- Runtime consumer: craft/props inventory for Story 1-6 cooking. NOT part of the W-Stage 3A
  Kitchen34InteractiveScene; **no existing owner in shared-kitchen coverage**.

### `public/assets/sets/proxy-v0.1/props.glb` (103 684 bytes, 52 nodes, 25 meshes)
- Nodes: `knife`, `pot`, `plate`, `tomato_whole`, `tomato_chopped`, `lettuce_whole`, `lettuce_chopped`,
  `mushroom_whole`, `mushroom_chopped`, plus unnamed grip/rest anchor nodes.
- Runtime consumer: same as above (Story 1-6 props). **No existing owner in shared-kitchen coverage**.

---

## Mount / fallback call sites (Kitchen34InteractiveScene.ts)
| Site | Behaviour |
|---|---|
| Lines 1310–1319 (`rebuildStations`) | If `library.createEquipment(equipmentKey)` fails, falls back to a procedural BoxGeometry (`userData.proceduralOwned = true`) |
| Lines 1360–1369 (`tool_hook` branch) | Hook holder mounted procedurally if `isBaseEquipmentKey(equipmentKey)` fails |
| Lines 1371–1431 (DLC appliances) | If `dlcLibrary.createEquipment(id)` fails, falls back to a procedural BoxGeometry |
| Lines 1400–1420 (`bind`) | Looks up `pointName` on the GLB model via `dlcLibrary.point()`; on failure, creates a procedural group `*_<pointName>` |

## Per-object mapping — shared-kitchen coverage
(Existing GLB = covered by an existing GLB; procedural = still model code)

| Shared-kitchen object | Sim kind / equipment | Existing GLB coverage | Runtime consumer | Still procedural? |
|---|---|---|---|---|
| `k34_counter_plate_1` | counter | surface_CR2_counter_plates + CR2_counter_plates (pilot-e-m-v0.1) | `mountCourseStationHolder` → `createCourseStationModel` | No — covered by existing GLB |
| `k34_counter_plate_2` | counter | surface_CR2_counter_plates + CR2_counter_plates | same | No — covered |
| `k34_counter_staging` | counter_straight | surface_CL1_counter_staging + CL1_counter_staging | same | No — covered |
| `k34_counter_prep` | counter | surface_N3_counter_prep + N3_counter_prep | same | No — covered |
| `k34_chop_board_1/2/3` | chopping_board | CL2_chop_station + surface_CL2_chop_station | same | No — covered |
| `k34_sink` | sink | N4_N5_sink_double + surface_N4_N5_sink_double | same | No — covered |
| `k34_hob_1` | hob | surface_N2_stove_pot + N2_stove_pot | same | No — covered |
| `k34_hob_2` | hob | surface_N2_stove_pot + N2_stove_pot | same | No — covered |
| `k34_pan_hob` | pan_hob | surface_N2_stove_pot + N2_stove_pot | same | No — covered |
| `k34_crate_1` | crate | batch_crate_wood + N6_crate_tomato | createCourseStationModel | Partial — crate mesh present |
| `k34_crate_2` | crate | see above | createCourseStationModel | Partial |
| `k34_crate_3` | crate | see above | createCourseStationModel | Partial |
|| `k34_crate_4` | crate | none | createCourseStationModel | **deferred to Fubuki** |
|| `k34_crate_5` | crate | none | createCourseStationModel | **deferred to Fubuki** |
|| `k34_crate_6` | crate | none | createCourseStationModel | **deferred to Fubuki** |
|| `k34_counter_aux_L` | counter (aux) | surface_N1_counter_aux_L + N1_counter_aux_L | createCourseStationModel | Existing asset — covered |
|| `k34_trash` | trash_bin | none | createCourseStationModel | **deferred to Fubuki** |
|| `k34_serving` | serving_station | surface_CR2_counter_plates + CR2_counter_plates | same | Existing asset — covered |
|| `k34_return` | return_station | CR1_counter_empty_target + surface_CR1_counter_empty_target | same | Existing asset — covered |
|| `k34_dlc_sauce` | sauce_dispenser | none | dlcLibrary | External DLC — no local reference |
|| `k34_dlc_grill` | grill | none | dlcLibrary | External DLC — no local reference |
|| `k34_dlc_blender` | blender | none | dlcLibrary | External DLC — no local reference |
|| `k34_dlc_drink` | drink_dispenser | none | dlcLibrary | External DLC — no local reference |
|| `k34_dlc_bellows_hook` | tool_hook | none | internal hook holder | **deferred to Fubuki** |
|| `k34_dlc_pitcher_dock` | — | none | internal dock | **deferred to Fubuki** |

## Explicitly identified reuse points (no new generation needed)
- `k34_counter_plate_1/2` → `surface_CR2_counter_plates` + `CR2_counter_plates` (pilot-e-m-v0.1)
- `k34_counter_staging` → `surface_CL1_counter_staging` + `CL1_counter_staging`
- `k34_counter_prep` → `surface_N3_counter_prep` + `N3_counter_prep`
- `k34_chop_board_1/2/3` → `CL2_chop_station` + `surface_CL2_chop_station`
- `k34_sink` → `surface_N4_N5_sink_double` + `N4_N5_sink_double`
- `k34_hob`/`k34_pan_hob` → `surface_N2_stove_pot` + `N2_stove_pot`
- `k34_crate_1/2/3` → `surface_N6_crate_tomato`, `surface_N7_crate_lettuce`, `surface_N8_crate_mushroom`
- `k34_serving` / `k34_return` → `surface_CR2_counter_plates` / `CR1_counter_empty_target`

## Missing object views (deferred to Fubuki — no local GLB or evidence image exists)
(This worker edits only this mapping report. No new code or asset generation.)

| Shared-kitchen object | Existing GLB coverage | Available image evidence | Status |
|---|---|---|---|
| `k34_crate_4` | none | `evidence/E-M-pilot-b3015da978af/kitchen.png`, `evidence/kitchen34-v1/contact-sheet.png` — kitchen layout only, no per-crate node for station 4 | **deferred to Fubuki** |
| `k34_crate_5` | none | same as above | **deferred to Fubuki** |
| `k34_crate_6` | none | same as above | **deferred to Fubuki** |
| `k34_trash` | none | same two images — no trash-station view | **deferred to Fubuki** |
| `k34_dlc_bellows_hook` | none | `evidence/T04-roundtrip/G1/blender/source-front.png`, `source-side.png` — Blender roundtrip renders (`art/fixtures/roundtrip.blend`), not kitchen34 set; no hook view | **deferred to Fubuki** |
| `k34_dlc_pitcher_dock` | none | same two images — no pitcher-dock view | **deferred to Fubuki** |
|| `k34_dlc_sauce`, `k34_dlc_grill`, `k34_dlc_blender`, `k34_dlc_drink` | none (External DLC) | no local GLB, no image evidence in inspected set | **deferred to Fubuki** |

## Node-instance caution
- `batch_crate_wood` (pilot-e-m-v0.1/kitchen.glb, node index 4) is a decorated crate mesh in a material
  batch, not a per-prop instance. Without node-instance evidence, this worker does not claim it is an
  individually reusable prop for any crate station.

## Status — no new generation
- This file is a strict asset inventory (existing GLB node/mesh names matched to scene station equipment keys).
- ALL "still procedural" entries reported in the original scope are listed above as deferred-to-Fubuki.
- No new GLB, model, procedural asset, or appearance was authored in this dispatch.
- Fubuki owns replacement modeling/QA; no duplicate model, tests, build, or git commit.
- Caution: `k34_dlc_pitcher_dock` is referenced in `bind('pitcher_dock')` but has no corresponding
  station in the station placement arrays — confirm before Fubuki assets.
