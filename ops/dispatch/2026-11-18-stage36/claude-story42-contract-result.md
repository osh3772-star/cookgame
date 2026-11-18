# Claude Opus — Story 4-2 scene contract alignment (implemented / awaiting verification)
Isolated checkout `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration` (HEAD `a3c63dd`, uncommitted edit). The main working copy, the shared scene, the 11/19 Fubuki audit and the coop=keys edits were not touched; they stay with Astra for the later merge.

Contract source: the MAIN working copy `src/visual/kitchen/Kitchen34InteractiveScene.ts` (Gemini):
- `setStory42CourseActive(active: boolean)`;
- `setStory42Poses(poses: Story42RaftPoseInput, simulationSeconds?: number)`, where `Story42RaftPoseInput` = `Readonly<Record<Story42RaftId, Story42RaftOffset>>` or `{ offsets }`;
- `setStory42AtmosphereTime(simulationSeconds: number)`.

Changed file: `C:/Users/eric5/orca/workspaces/오버쿡/surf34-playable-integration/src/visual/kitchen/Kitchen34PlayController.ts`
- **Course activation** (unchanged): `setStory42CourseActive(preset.story42Course === true)` on every course activation, retry and switch.
- **Course start** (was `setStory42RaftOffsets`): `setStory42Poses(story42.getOffsets(), story42.elapsedSeconds)`.
- **Each tick** (`advanceStory42Course`, was `setStory42RaftOffsets` + `setStory42BeltVisuals`):
  - when `step.moved`, `setStory42Poses(runtime.getOffsets(), runtime.elapsedSeconds)`;
  - otherwise `setStory42AtmosphereTime(runtime.elapsedSeconds)`.
  - Both use the runtime's gameplay clock, so a pause (dt 0, early return) freezes rafts and atmosphere.
- `runtime.getOffsets()` returns `Readonly<Record<Story42RaftId, Story42RaftOffset>>`, which is the scene's first `Story42RaftPoseInput` form. No casts or type assertions were used.

Belt visuals: no scene hook is needed, so no patch file was added.
- The belt tiles are raft stations, which the main scene mounts under `visual.raftRoots[raftId]`.
- Items on them render at `stationAnchors` (`STATION_SLOT` owners), so they ride the raft and step tile to tile as the runtime hops them every 1 s (DEV).
- `step.beltVisuals` (interpolated positions) is still returned by the runtime if a smoothing hook is wanted later.

Merge note:
- This checkout's own `Kitchen34InteractiveScene.ts` has no Story 4-2 methods yet. The controller type-checks only after Gemini's main scene is merged in; Astra handles that merge.
- No other controller, campaign, round or app lines changed in this task.

Fubuki checks:
- the rafts' visual poses match the deck the chefs walk on through closing and opening;
- swamp atmosphere advances while playing and freezes on pause;
- belt items step across tiles into the trash on both rafts;
- course switch and retry rebuild the raft scene.

DEV: raft schedule, belt dwell, all coordinates (unchanged from `claude-story42-playable-result.md`).
Not run: tests, typecheck, lint, build, browser.
