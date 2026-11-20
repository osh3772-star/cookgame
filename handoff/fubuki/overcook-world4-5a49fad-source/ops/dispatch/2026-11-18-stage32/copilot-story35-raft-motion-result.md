`Story35RaftMotion.ts` implements pure, configurable simulation-time translations for the stable `fryer`/`prep` roots; no renderer, timer, inventory or geometry edits.
Config types: `Story35RaftMotionConfig`, `Story35RaftMotionDurations`, `Story35RaftMotionWaypoints`; default `STORY35_RAFT_MOTION_DEV_CONFIG` derives side endpoints, floor dimensions and shared deck Y from Story35 Layout.
Waypoints configure aligned floor-center X, `northRaftId`, separated root Z offsets and exact edge-contact root Z offsets; constructor clones and validates finite values, positive durations, supported crossing clearance and shared movement bounds.
Pure API: `getStory35RaftSnapshot(timeSeconds: number, config: Story35RaftMotionConfig = STORY35_RAFT_MOTION_DEV_CONFIG): Story35RaftMotionSnapshot`.
State API: `new Story35RaftMotion(config?)`; `update(dt: number): Story35RaftMotionSnapshot` freezes on `dt <= 0`, `getSnapshot(): Story35RaftMotionSnapshot`, `reset(): void`.
Snapshot includes `offsets`, `phase`, normalized `phaseProgress`, full-pair `cycleTimeSeconds`/`cycleIndex`, `exchangeDirection`, `fryerSide`, and `centralJoinOpen`.
Course-transform helpers: `getStory35RaftStationPoses(snapshot): Kitchen34StationPlacement[]` and `getStory35RaftStationColliders(snapshot): StaticBoxXZ[]`.
DEV default phases are 12/4/6/2/8/2/6/4 seconds per exchange; each interpolation is single-axis smoothstep with zero endpoint velocity, shared Y, and no yaw.
`STORY35_RAFT_MOTION_DEV_METADATA` exposes the tuning and route status; the DEV loop is 44 seconds per exchange and 88 seconds per full left-right-return cycle.
Source clarification establishes fryer north/prep south in both exchange directions; X exchange reverses while north/south alignment repeats. This follows the observed return path rather than a strict reverse-Z route; exact trigger, path and timing remain unmeasured.
DEV clearance is 0.35 per raft edge while separated, then exact floor-edge contact for the temporary join; source contact tolerance remains unresolved, and no floor overlap or fixed bridge is authored.
Changed files: `src/visual/levels/Story35RaftMotion.ts` and this report.
Implementation complete / verification pending; no QA commands were run.
