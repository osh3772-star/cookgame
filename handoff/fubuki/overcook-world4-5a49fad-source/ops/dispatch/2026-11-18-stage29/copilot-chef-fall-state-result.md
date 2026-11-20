`ChefFallState` is a per-chef simulation-time lifecycle with `beginFall`, `advance`, `consumeFallStartEvent`, `acceptRespawn`, `reset`, and `getSnapshot`.
Host hooks: drain each fall-start event to apply item/work/dash/interaction policy; advance with simulation dt; when `respawnReady`, select and occupancy-check a legal pose, then call `acceptRespawn(pose)`; use snapshot flags/progress and call `reset` or discard the instance on lifecycle changes.
DEV gravity, kill plane, water depth, horizontal drift, respawn delay, and recovery are explicit; recovering movement/interaction default false. No inventory or spawn selection is performed here.
Changed files: `src/visual/movement/ChefFallState.ts` and this report. Implementation dependency only / verification pending; no QA commands were run.
