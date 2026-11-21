# Story 4-2 swamp raft visual and scene integration

- Status: **구현 완료 / 검증 대기** (no code QA, typecheck, lint, tests, build, browser run, or commit/push executed).
- Files:
  - New: `src/visual/levels/Story42SwampRaftVisual.ts`
  - Modified: `src/visual/kitchen/Kitchen34InteractiveScene.ts` (preserved all concurrently authored `HangryHorde11` fields/methods and existing courses)
  - Report: `ops/dispatch/2026-11-18-stage36/gemini-story42-scene-result.md`
- `Story42SwampRaftVisual` (`src/visual/levels/Story42SwampRaftVisual.ts`):
  - Exposes `root`, `raftRoots` (`northRaft`, `southRaft`), `setRaftPose(raftId, pose)`, `setRaftPoses(poses)`, `setSimulationTime(seconds)`, and idempotent `dispose()` that cleans only owned geometries/materials without touching foreign station holders.
  - Consumes `Story42KitchenLayout` constants (`STORY42_RAFT_LOCAL_FLOOR_RECTS_DEV`, `STORY42_RAFT_INITIAL_OFFSETS_DEV`, `STORY42_COUNTER_BELTS_DEV`, `STORY42_MOVEMENT_BOUNDS_DEV`, `STORY42_VIEW_BOUNDS_DEV`) to build two Z-pole mossy bamboo rafts flush at `y = 0`, foam collars, murky green swamp water with animated flow streaks, north swamp mud banks/trees/lily pads outside view/play bounds, per-raft east-rim hanging wooden lanterns, and per-raft blue counter-height L-shaped conveyor belt plates (`y = 0.80..0.819`) with animated chevron arrows along `tile.directionX/Z`.
- `Kitchen34InteractiveScene` (`src/visual/kitchen/Kitchen34InteractiveScene.ts`):
  - Added `Story42RaftPoseInput`, `story42CourseGroup`, `setStory42CourseActive(active)`, `setStory42Poses(poses, simulationSeconds?)`, `setStory42AtmosphereTime(simulationSeconds)`, `buildStory42Layout()`, `teardownStory42Layout()`, plus `rebuildStations()`, `syncCourseGroupVisibility()`, and `dispose()` hooks. `setStory42Poses` accepts both `{ offsets }` (`Story42RaftMotionSnapshot`) and direct `Record<Story42RaftId, Story42RaftOffset>`.
  - Mounts all 38 raft-local station placements from `STORY42_LOCAL_STATIONS_BY_RAFT` via `mountCourseStationHolder` onto `visual.raftRoots[raftId]` (including `STORY42_DOUBLE_SPAN_MODELS_DEV` spans for `s42_north_sink` and `s42_south_serving_hatch`) so shared equipment models, crate badges, FX anchors, lanterns, and belt surfaces move rigidly with per-frame raft pose updates.
- Remaining / DEV unknowns for next steps & Fubuki QA:
  - Central round/play wiring (`Kitchen34PlayController`, `Story16PlayableApp`, `CampaignLevelCatalog`) is not part of this task (`Story42FloorGeometry`, `Story42RaftMotion`, and `Story42RaftRuntime` already exist alongside these files).
  - All raft deck mesh dimensions, water level (`-0.44`), lantern geometry/glow cadence, swamp backdrop trees, and belt chevron speed (`0.7`) are authored DEV visuals informed by `preview-1.jpg` and `preview-2.jpg`, not retail measurements.
