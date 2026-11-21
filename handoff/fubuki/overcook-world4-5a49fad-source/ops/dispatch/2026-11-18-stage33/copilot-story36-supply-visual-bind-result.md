# Story 3-6 supply raft visual binding

- Status: implementation complete / verification pending; no QA commands or commit/push run.
- Modified: `src/visual/levels/Story36RiverMineVisual.ts`.
- Added `loadSupplyRaftGlb` (enabled unless false) and `supplyRaftGlbUrl` options, plus independent `getSupplyGlbLoadStatus()` and `getSupplyGlbLoadError()` accessors.
- Successful `loadStory36SupplyRaftAsset()` mounts `supplyRaft` under `raftRoots.supplyPlatform` and hides only `fallbackGroups.supplyPlatform`; crates, water/foam, and the raft root remain untouched.
- Failure retains the procedural fallback and records its error; there is no retry loop.
- Dispose releases an already loaded asset once; a load resolving after disposal is immediately disposed.
- The GLB is not loaded or runtime-tested here; Astra supplies the binary before staging.
