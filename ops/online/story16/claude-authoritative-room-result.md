# Claude Opus — Story 1-6 online authoritative two-seat room + protocol (implemented / awaiting verification)
Isolated checkout `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo` (pinned `d77b058`, uncommitted).

**Not touched:**
- local `coop=keys` / `LocalCoopInputRouter`;
- `Story16StateEngine` / `story-1-6-*` / `kitchen-core` / `MovementController`;
- 3D assets, `package.json` / lockfile (changed by another worker, not me);
- the Linux pilot.

No QA, tests, build, commit, push or deployment.

**Status by category** (per FINAL_DESIGN §4): code written in isolation only. Not run in isolated tests, not played in 3D, not deployed to the VM, no original-game measurement.

## Files (complete paths)
- `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/src/online/story16/protocol.ts`: typed wire protocol `story16-online/1`, constants, `parseStory16ClientMessage`, `story16CommandKeyString`.
- `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/authoritative-room.ts`: `createStory16AuthoritativeRoom`, `Story16AuthoritativeRoom`, `Story16RoomOptions`, `Story16RoomOutputPort`, `createStory16RoomCode`, `STORY16_ONLINE_MOVEMENT_DEV`.
- `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/ops/online/story16/claude-authoritative-room-result.md` (this report).

**Contracts already sent:**
- DTO names to the coordinator: msg_417d93e1a9c6.
- Room adapter signatures to DeepSeek `ctx_1cd4afa24bfe`: msg_06a321e28176, with a coordinator copy msg_31a3f3655dbb.
- The existing `src/online/story16/presentation-events.ts` (another worker's) imports `Story16PresentationEventDto`, which matches.

## What the room does (reusing the real core)
- **One engine per room.** One `Story16StateEngine` (the existing TEST rule module by default, or `ruleModule`) with `configureActors(['chef_1','chef_2'])`.
- **Uses the engine's own calls:**
  - kitchen commands through `interactAtPositionAs` / `chopAtPositionAs`;
  - time through `tick`;
  - start / restart / plate mode / stage through `startCountdown` / `restartRound` / `setPlateReturnMode` / `transitionToStage`;
  - state through `getSnapshot`.
- **Shared movement and map.** Movement uses the existing `MovementController` against the active layout's colliders and bounds, plus the other chef's body. Map, stations, recipes, orders and score are all the engine's.
- **Authenticated seat binding.**
  - The transport authenticates `principalId` and calls `connect(connectionId, principalId)`.
  - The seat comes only from the connection binding, never from message fields. Fixed P1 → chef_1 and P2 → chef_2.
  - `actorId` in messages must equal the bound chef, otherwise `rejected_actor_mismatch`.
  - A third joiner gets `room_full`; joining mid-match gets `match_in_progress`.
  - A random `seatToken` (24 bytes via `crypto.getRandomValues`) is issued per seat. Reconnect needs the token and the same principal.
  - Join checks protocol version, level `story-1-6`, the engine's `ruleModuleId` and the room code.
- **Lobby/start.** Both seats send `set_ready`; P1's `host_control start_round` starts the clock once (engine `startCountdown` refuses repeats).
  - `restart_round` only after ENDED: engine reset, `matchEpoch+1`, spawns reset, fences reset, full snapshot to both seats after the next tick.
  - Host-only `set_plate_return_mode` in the lobby. `transition_stage` is DEV and only while playing (the local TEST rules have no automatic stage schedule).
- **Movement vs kitchen commands.**
  - `move_frame` is a world-XZ intent, latest `moveSeq` wins, magnitude clamped to 1. It is neutralised after a 250 ms TTL (DEV) and on disconnect.
  - `kitchen_command` (`interact` = Space, `work` = C) executes at the server pose at execution time. Distance and facing are rechecked by the engine's `findNearestStation`.
  - Commands are refused unless the engine is PLAYING.
- **Fixed tick.** 20 Hz (DEV), with a ≤10-tick catch-up cap. Broadcast every 2 ticks (10 Hz DEV), plus any tick with events.
  - Tick order: grace expiry → movement → commands → `engine.tick(1/20)` → events → broadcast.
  - Commands run round-robin, one per seat per pass, with seat priority alternating by tick parity. Contested objects resolve deterministically: the engine is sequential, so only the first touch succeeds.
- **Epoch/seq fences.**
  - `matchEpoch` (bumped by restart).
  - `connectionEpoch` (bumped on every join/reconnect; `set_ready` and host controls are fenced too).
  - `inputStreamEpoch`: a higher one adopts a new stream, fencing older queued commands and restarting sequences; a lower one is `rejected_stale_stream`.
  - `commandSeq` runs in order within a 3-tick reorder window (DEV), then the gap is skipped and late copies get `rejected_superseded`.
  - Per-seat pending cap of 32.
- **Idempotency.** The key is `seat:matchEpoch:inputStreamEpoch:commandSeq`. An executed or superseded result is cached (512 per seat, insertion-evicted), and a duplicate send returns the cached result with `duplicate:true`, never re-executing. Pending duplicates answer `pending`; already-passed seqs that were evicted answer `rejected_bad_sequence`.
- **Scoring and order removal once.** They happen inside the single engine call of a `served_order` command. Because a key executes at most once, no duplicate score, order removal or plate return can come from resends. The receipt is copied into the result and into the `order_served` event.
- **Reconnect.**
  - A drop calls `disconnect`: the seat turns `provisional` with `graceDeadlineMs = now + 15 000` (DEV), movement is neutralised, ready is cleared, and queued commands are cached as `rejected_stale_connection` (old-connection input is never replayed).
  - The held item stays in the chef's hand during grace.
  - `reconnect_seat` → new `connectionEpoch`, `join_accepted{reconnected:true}` with a full `Story16RoomSnapshotDto`. `query_command_results` reports executed / pending / not_found.
  - The same principal opening a second socket takes over: the old one gets `protocol_error stale_connection` and `close(old,'replaced')`.
- **Grace expiry / leave while playing.** The seat is released. The held item is returned once: the room runs the engine's own interaction at the position of the first empty counter that has no other station within 0.25, verifies the station, then emits `held_item_returned`. The chef stays idle in the world, and the seat reopens for new players only after the round ends.
- **Output split.**
  - `room_snapshot` (full) on join, reconnect, `request_snapshot` and restart.
  - `tick_update` carries seats, chefs and timer each broadcast; the engine snapshot is included only when non-clock fields changed.
  - `command_result` goes to the issuer only.
  - Presentation events carry a monotonic `eventId` and `confirmedAtTick`. Events raised between ticks confirm at the next tick.

## Remaining limits (precise)
1. **Not type-checked or run.** `server/**` is outside `tsconfig.json` `include` (`src` only). The transport build or a tsconfig owner must include it or give it its own tsconfig. Imports are relative: `../../src/...`.
2. **No transport, auth or registry here.** Colyseus binding, principal authentication, room-code registry and room disposal belong to DeepSeek. `createStory16RoomCode` uses `Math.random` unless a random function is passed (not secret; it is a lobby code).
3. **Movement constants are mirrored, not shared.** `STORY16_ONLINE_MOVEMENT_DEV` copies the private constants of `Story16PlayableApp` (3.8 / 3.3 / 15 / 0.3 / 0.28). Drift is possible until they are exported from the core.
4. **No movement prediction or reconciliation.** Clients render server poses (remote interpolation and local prediction are presentation work). Yaw changes only while moving (same as local). Movement intent is world-space; the client converts with its camera yaw.
5. **Held-item return has an edge case.** The engine has no drop API, so the return relies on the nearest-station pick at distance 0. If no qualifying empty counter exists, the item stays in the idle chef's hand until the round reset. If the engine picked an unexpected station, its action would already have run. The 0.25 clearance filter guards against that, but it is not verified.
6. **Engine-wide fields are shared.** `lastActionMessage`, `activeActorId` and `heldItem` (the observed-chef fields) in the engine snapshot are global. Clients must use `heldItemsByActor` / `Story16ChefPoseDto.held`.
7. **No pause and no mid-match joiners.** Online has no pause. A third player mid-match is refused. Same-match recovery after a process/VM restart is not supported (state is in memory only).
8. **Broadcast cost.** Engine-change detection JSON-serialises the snapshot each broadcast (small state). Rice cooking (`elapsedSec`) re-sends the engine snapshot every broadcast while a pot cooks. No delta patches beyond that.
9. **No rate limiting of movement frames** (latest-wins only). Bounded command queue and result cache only.
10. **TEST rules and score.** Orders, score and timers are the existing TEST rule module. There are no two-player-specific original-game values (star thresholds, timers, spawns unmeasured). Pilot +28 is not an original score.
11. **Stage transitions.** These come only from the engine's own schedule (none in the TEST rules) or the DEV host control. The local app triggers them externally as well.

## Fubuki checks (when the transport exists)
- **Lobby:** join/third-join reject; ready → P1 start once.
- **Kitchen:** P1 chop lettuce → P2 plate and serve. Both clients match: one delivery, one score change, the order removed once.
- **Duplicates and staleness:**
  - a duplicate `kitchen_command` gets the cached result with no second score;
  - a reordered seq inside and after the window;
  - stale match/connection/stream rejects;
  - a forged `actorId` rejects.
- **Disconnects:** 0.5 s / 3 s / 10 s drop → reconnect snapshot and results query. A drop over 15 s returns the item once to a counter.
- **Lifecycle and parity:** restart bumps `matchEpoch`; old commands are refused. Local coop=keys regression unchanged.
