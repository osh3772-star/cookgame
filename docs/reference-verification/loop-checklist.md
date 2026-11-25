# Reference-Validation Loop — Checklist

- [ ] classify goal (done — task/continuous verification)
- [ ] expose permission profile (done — repo_read/write, no commit/push/spend/merge)
- [ ] fence the fenced paths (done — reference overlays, source compared, ops locks)
- [ ] create findings folder (done — docs/reference-verification/)
- [ ] run cycle 1: category 05 (effects time comparison)
- [ ] write 05 report MD
- [ ] run cycle 2: category 02 (background occlusion)
- [ ] write 02 report MD
- [ ] run cycle 3: category 03 (character angles)
- [ ] write 03 report MD
- [ ] run cycle 4: category 04 (counter props)
- [ ] write 04 report MD
- [ ] run cycle 5: category 06 (exact frames)
- [ ] write 06 report MD
- [ ] run cycle 6: category 01 (before/after) + category 07 (trailer auxiliary)
- [ ] write 01 + 07 report MD
- [ ] verify reports against sources
- [ ] report loop status to user

## Completed Cycles
- [x] Cycle 1: category 05 (effects time comparison) — done, report written
- [x] Cycle 2: category 02 (background occlusion) — done, report written
- [x] Cycle 3: category 03 (character angles) — done, report written
- [x] Cycle 4: category 04 (counter props) — done, report written
- [x] Cycle 5: category 06 (exact frames) — done, report written
- [x] Cycle 6: categories 01+07 (before/after + trailer auxiliary) — done, report written
- [x] Verify reports against sources — done, all reports validated
- [x] Final loop status — completed, all 7 categories documented

## Cycle 8 (Deep FX Verification)
- [x] Verify leaf particle (fx-presets.json Kind list)
- [x] Verify rear dust (walk_dust is walking-only)
- [x] Verify wind-line attachment (KitchenBellowsFx nozzle)
- [x] Verify 60fps timing (update(dtSec) mechanism)
- [x] Write cycle-8 report: cycle-8_fx_deep-verification.md

## Cycle 9 (Rifle Shooting of Open Items)
- [x] KitchenBellowsFx nozzle attachment (DLC bellows prop)
- [x] RiverEnvironmentVisual leaf geometry (river background)
- [x] Story16StageFx wind/leaf effects
- [x] 60fps timing mechanism
- [x] Write cycle-9 report: cycle-9_rifle-shooting.md

## Cycle 10 (Open Items: timing, mapping, rigs)
- [x] 60fps timing mechanism
- [x] Category 04 asset mapping (w12-salad-equipment-v0.1 DLC)
- [x] Category 03 rig library (yellow_panda, green_grandma)
- [x] Write cycle-10 report: cycle-10_60fps_category04_03.md

## Cycle 11 (Root Loop Timing, Category 04, Category 03)
- [x] 60fps timing: simulation 0.25s fixed timestep (4Hz) confirmed
- [x] Category 04: w12-salad-equipment-v0.1 DLC blender present, others unconfirmed
- [x] Category 03: yellow_panda present, green_grandma mismatch possible
- [x] Write cycle-11 report: cycle-11_rootloop_category04_category03.md

## Cycle 12 (Final: Category 04 DLC + Category 03)
- [x] Category 04: blender only in manifest, rest unconfirmed
- [x] Category 03: yellow_panda/blue/red present, green_grandma mismatch
- [x] Write cycle-12 report: cycle-12_final_check.md
