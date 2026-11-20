import type { ClipName, NormalizedClipEvent } from '../contracts-bridge';

export interface PendingSubframeEvent {
  readonly dedupeKey: string;
  readonly actorId: string;
  readonly runId: number;
  readonly cycle: number;
  readonly clipName: ClipName;
  readonly event: NormalizedClipEvent;
  /** Exact monotonic elapsed time (seconds) inside this run when the event triggers. */
  readonly triggerRunTimeSec: number;
  /** Remaining scaled frame duration (seconds) after `triggerRunTimeSec`. */
  readonly remainingFrameSec: number;
}

export interface ActiveRunEventState {
  readonly actorId: string;
  readonly runId: number;
  readonly clipName: ClipName;
  readonly loop: boolean;
  readonly durationSec: number;
  readonly events: readonly NormalizedClipEvent[];
  runElapsedSec: number;
}

/**
 * Deterministic normalized-time [0, 1] event crossing detector (Card T09, Appendix E6 & E7).
 *
 * Guarantees:
 * 1. Deduplication key `${actorId}:${runId}:${cycle}:${eventId}` fires at most once per cycle.
 * 2. Low-FPS spikes (even dt > durationSec) emit every crossed cycle event in exact chronological order,
 *    reporting exact `triggerRunTimeSec` so SceneHost/ChefVisual evaluates socket matrices at the
 *    sub-frame pose rather than end-of-frame pose.
 * 3. Fading-out previous runs are never passed to `collectCrossedEvents`, preventing stale attachment triggers.
 */
export class ActionEventDispatcher {
  private readonly firedKeys = new Set<string>();

  public clearActorHistory(actorId: string): void {
    const prefix = `${actorId}:`;
    for (const key of this.firedKeys) {
      if (key.startsWith(prefix)) {
        this.firedKeys.delete(key);
      }
    }
  }

  public reset(): void {
    this.firedKeys.clear();
  }

  public collectCrossedEvents(
    state: ActiveRunEventState,
    scaledDtSec: number
  ): PendingSubframeEvent[] {
    if (scaledDtSec <= 0 || state.durationSec <= 1e-6 || state.events.length === 0) {
      state.runElapsedSec += Math.max(0, scaledDtSec);
      return [];
    }

    const prevElapsed = state.runElapsedSec;
    const rawNextElapsed = prevElapsed + scaledDtSec;
    const D = state.durationSec;
    const effectiveEnd = state.loop ? rawNextElapsed : Math.min(rawNextElapsed, D);

    const out: PendingSubframeEvent[] = [];

    if ( effectiveEnd > prevElapsed ) {
      const startCycle = state.loop ? Math.max(0, Math.floor(prevElapsed / D)) : 0;
      const endCycle = state.loop ? Math.max(0, Math.floor(effectiveEnd / D)) : 0;

      for (let cycle = startCycle; cycle <= endCycle; cycle++) {
        for (const ev of state.events) {
          const u = Math.min(1, Math.max(0, ev.normalizedTime));
          const tau = (cycle + u) * D;

          const crossed =
            u === 0 && cycle === 0 && prevElapsed === 0
              ? effectiveEnd > 0
              : tau > prevElapsed + 1e-9 && tau <= effectiveEnd + 1e-9;

          if (!crossed) continue;

          const dedupeKey = `${state.actorId}:${state.runId}:${cycle}:${ev.eventId}`;
          if (this.firedKeys.has(dedupeKey)) continue;
          this.firedKeys.add(dedupeKey);

          out.push({
            dedupeKey,
            actorId: state.actorId,
            runId: state.runId,
            cycle,
            clipName: state.clipName,
            event: ev,
            triggerRunTimeSec: tau,
            remainingFrameSec: Math.max(0, rawNextElapsed - tau)
          });
        }
      }
    }

    out.sort((a, b) => a.triggerRunTimeSec - b.triggerRunTimeSec);
    state.runElapsedSec = rawNextElapsed;
    return out;
  }
}
