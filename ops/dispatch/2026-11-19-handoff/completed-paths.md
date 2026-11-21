# Handoff completed paths

## Explicitly completed audit evidence
- `handoff/CODE_AUDIT_2026-11-18.md`
- `handoff/DUPLICATE_DECLARATION_CAUTION_2026-11-18.md`
- `handoff/FIX_COMPLETE_2026-11-18.md`
- `handoff/CODE_AUDIT_SHARED_2026-11-18.md`

The first three are explicit completed audit sources. `handoff/CODE_AUDIT_SHARED_2026-11-18.md` is an ongoing Muse/Meta coordination log, not completed-audit evidence.

## `coop=keys` implementation paths
- `src/visual/campaign/CampaignSelectApp.ts`
- `src/visual/campaign/CoopLaunchOptions.ts`
- `src/visual/input/KeyboardInput.ts`
- `src/visual/input/LocalCoopInputRouter.ts`
- `src/visual/input/LocalCoopJoinOverlay.ts`
- `src/visual/story16/Story16PlayableApp.ts`

Explicit key-layout test evidence:
- `src/visual/input/__tests__/local-coop-keyboard.test.ts`

These six implementation paths and the test are present in the current worktree. The implementation is local co-op code, not a Blender or game-content change.

## Lettuce fix
- `src/visual/story16/Story16StageSceneBuilder.ts`

The current file contains the reported fallback/top-icon implementation. However, it has no tracked Git diff and its named report `handoff/LETTUCE_CRATE_FIX_2026-11-18.md` is absent locally. The VM-only execution log and external PC scripts cited by the handoff are not present as repository evidence. Therefore the lettuce fix is **not proven as a commitable handoff change** from the current worktree alone.

## Completed audit code fixes that are distinguishable from ongoing work
- `src/visual/levels/Story33KitchenCourse.ts`
- `src/visual/levels/Story13KitchenVisual.ts`
- `src/visual/levels/Story24MineShellAssetLoader.ts`
- `src/visual/levels/Story24MineVisual.ts`
- `src/visual/levels/Story35KitchenCourse.ts`

The audit names these as build/runtime fixes. Their `.bak-20261118` copies are backup evidence but are not commit targets.

## Ongoing Muse/Meta or overlapping scene/controller/level paths
- `src/visual/kitchen/Kitchen34InteractiveScene.ts`
- `src/visual/kitchen/Kitchen34PlayController.ts`
- `src/visual/kitchen/KitchenVisualBridge.ts`
- `src/visual/levels/HangryHorde11PrepStation.ts`
- `src/visual/levels/RiverEnvironmentVisual.ts`
- `src/visual/levels/ShuttlePlatformState.ts`
- `src/visual/levels/Story11KitchenVisual.ts`
- `src/visual/levels/Story13KitchenVisual.ts`
- `src/visual/levels/Story14KitchenVisual.ts`
- `src/visual/levels/Story21RiverVisual.ts`
- `src/visual/levels/Story22SkyVisual.ts`
- `src/visual/levels/Story23SkyVisual.ts`
- `src/visual/levels/Story24MineVisual.ts`
- `src/visual/levels/Story25MineVisual.ts`
- `src/visual/levels/Story26KitchenCourse.ts`
- `src/visual/levels/Story26MineVisual.ts`
- `src/visual/levels/Story31CastleVisual.ts`
- `src/visual/levels/Story32CastleAssetLoader.ts`
- `src/visual/levels/Story32CastleVisual.ts`
- `src/visual/levels/Story32FloorGeometry.ts`
- `src/visual/levels/Story32PortalVisual.ts`
- `src/visual/levels/Story33CastleVisual.ts`
- `src/visual/levels/Story33FloorGeometry.ts`
- `src/visual/levels/Story33KitchenCourse.ts`
- `src/visual/levels/Story34CastleAssetLoader.ts`
- `src/visual/levels/Story34KitchenCourse.ts`
- `src/visual/levels/Story35KitchenCourse.ts`
- `src/visual/levels/Story36KitchenCourse.ts`
- `src/visual/levels/Story36RiverMineVisual.ts`
- `src/visual/levels/Story41KitchenCourse.ts`
- `src/visual/levels/Story41StreetTrafficController.ts`
- `src/visual/levels/Story41StreetVisual.ts`
- `src/visual/levels/Story41TrafficLights.ts`
- `src/visual/levels/SurfStory34WaveVisual.ts`
- `src/visual/story16/Story16PlayableApp.ts`

These paths overlap existing shared scene/controller or level work and/or are part of the ongoing Muse/Meta audit. `Story13KitchenVisual.ts`, `Story24MineVisual.ts`, `Story33KitchenCourse.ts`, `Story35KitchenCourse.ts`, and `Story16PlayableApp.ts` also overlap the explicit audit/coop lists above; they are not to be recommitted or rewritten merely from this handoff inventory.

## Unproven or excluded handoff items
- `handoff/LETTUCE_CRATE_FIX_2026-11-18.md`: absent locally; no repository result.
- VM execution log `~/workspace/goals/goal-3/hidden_files/2026-11-19-0135-coop-run-log.md`: not local repository evidence.
- PC scripts `C:\Users\eric5\full-loop.py` and `C:\Users\eric5\check-crate-deep.py`: outside this repository and not inspected as committed evidence.
- The 13-story playtest, dead-code scan, performance report, and named external reports remain unproven here unless their local report/data files are supplied.
- Blender handoff/design/dispatch documents are process evidence, not completed Blender model replacements.
- No Blender submission or GLB asset was classified as completed by this handoff integration read.
