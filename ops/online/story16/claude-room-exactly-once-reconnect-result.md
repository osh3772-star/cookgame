# Claude Opus — Story 1-6 room: exactly-once results across resend and reconnect (implemented / awaiting verification)
Worktree `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo`, HEAD `6e2666d` (uncommitted).

**Scope:**
- Room logic only.
- Not touched: `server/story16/transport/**` (other worker), protocol, browser client, engine and rules.
- No QA, VM run, tests, typecheck, build or commit.

## Changed files
- `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/server/story16/authoritative-room.ts` (+24 / -7)
- `C:/Users/eric5/orca/workspaces/오버쿡/story16-online-duo/ops/online/story16/claude-room-exactly-once-reconnect-result.md` (this report)

## Already in place (kept unchanged)
- **One engine.** One `Story16StateEngine` per room. Chop/wash, plate transfer and serving all go through `interactAtPositionAs` / `chopAtPositionAs` at the server pose.
- **Score applied in one engine call.** Order removal, score and plate return happen inside the single engine call of a `served_order` interaction.
- **Exactly-once key.** A command key (`seat:matchEpoch:inputStreamEpoch:commandSeq`) executes at most once, enforced by `lastExecutedSeq`. Results are cached (512 per seat). `executed` results carry the engine's `servedReceipt` (`scoreDelta`, `orderId`, …).
- **Reconnect.** Reconnect gives a full snapshot (score, orders, hands). `query_command_results` answers from the cache.
- **Client side (other workers).** The browser client already rotates its input stream on reconnect and queries its unsettled keys (`Story16OnlineBrowserApp` `join_accepted` → `query_command_results`; `command_results_reply` → snapshot resync when `executedAtTick` is newer).

## Actual gaps fixed
1. **Duplicate rejected before the cache.**
   - Before: `handleKitchenCommand` checked the match/connection/stream fences *before* the result cache. A resend of an already-served command that still carried its old `connectionEpoch` or stream (sent after a reconnect, or after a takeover) got `rejected_stale_connection` / `rejected_stale_stream`. The client would read a failed serve while the score had already been applied.
   - Now: after the actor check, a key with a cached final result always returns that same result (`duplicate: true`, same `executedAtTick`, outcome and receipt) before any fence. It never runs a second time. Unknown keys still go through every fence.
2. **Cached results could change.**
   - Before: `cacheResult` replaced existing entries. A seq fenced at disconnect (`rejected_stale_connection`) could later be re-cached as `rejected_superseded` by the gap skip if the same stream continued after a takeover. A query and a duplicate send would then see different values.
   - Now: the first final result for a key wins and is never replaced.
3. **Fenced seqs stayed below the cursor.**
   - Before: `neutraliseInput` did not advance `lastExecutedSeq`. Later commands in the same stream waited out the reorder window, and the gap skip re-cached those keys.
   - Now: the cursor moves past every fenced seq.
4. **Fenced results cached under the wrong key.**
   - Before: rejected commands were cached under the room's *current* epochs. On `restart_round`, `matchEpoch` was bumped before fencing, so leftover input would have been cached under the *new* match's key. That could then shadow a genuine new command with the same seq.
   - Now: each pending command stores the exact key it arrived with. Fenced and executed results are cached under that key, and restart fences before bumping the epoch.

## Resulting flow (P1 chop → P2 plate → serve, P2 drops and returns)
- **Execution.** The serve runs once at the server tick. The score changes once in the engine. The `command_result` (executed, with the receipt) goes to the issuer if connected, and is cached either way. `order_served` goes to every connected seat.
- **On the drop.** P2's queued, not-yet-run commands are cached as `rejected_stale_connection` (never run).
- **On reconnect.** `join_accepted{reconnected:true}` carries the full snapshot: the same score, orders and hands the other seat sees. The query for the old keys returns the original cached results, the same values as the live reply. Resending an old key returns that cached result too, with no second score.

## Remaining limits
- **Evicted keys.** A key evicted from the 512-entry cache answers `not_found` on query. A resend in the current stream gets `rejected_bad_sequence`, still with no re-execution. The client keeps at most 32 unsettled keys, so this needs over 512 later commands from one seat.
- **Results cleared when the seat is freed.** Results are cleared when a seat is released (grace expiry, leave) or newly joined. A fresh joiner cannot query a previous occupant's commands.
- **Receipt shows the delta only.** The served receipt carries `scoreDelta`, not the running total. The total comes from the snapshot (`engine.score`) or the next `tick_update`. Adding a `scoreAfter` field would need a protocol change and was not made.
- **Unverified.** The room is outside `tsconfig` `include` (`src` only), so it is not type-checked. Nothing has run.

## Fubuki checks
- **Duplicate serve.** Send the same serve key twice; then send it again after a reconnect with the old `connectionEpoch`. Expect the same executed result each time, `duplicate:true` on repeats, and the score changing once.
- **Drop with queued commands.** Drop while commands are queued; reconnect and query. Expect `rejected_stale_connection` for those keys, and the same answer on repeated queries.
- **Takeover on the same stream.** Commands after the fenced seqs run without a 3-tick stall.
- **Restart.** After restart, new commands at seq 1 run normally.
