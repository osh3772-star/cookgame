/**
 * Story 1-6 online two-seat co-op: end-of-round result screen driven by the authoritative server
 * state. See `OnlineResultsView.ts` for the presenter contract
 * (`new OnlineResultsView(root, callbacks)` → `syncFromServer(state, localSeatId)` →
 * `notifyActionDenied(msg)` → `dispose()`).
 */

export { OnlineResultsView, deriveOnlineRoundResult } from './OnlineResultsView';
export type {
  OnlineResultsCallbacks,
  OnlineResultsServerState,
  OnlineResultsViewUpdate
} from './OnlineResultsView';
