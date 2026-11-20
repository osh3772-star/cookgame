/**
 * Client-side state reconciliation for online 2-player Story 1-6.
 *
 * The room is authoritative: this controller never simulates gameplay, never scores and never
 * creates items. It only
 * - accepts the authoritative version stream (full snapshots and versioned deltas),
 * - gates presentation events on the confirmed version and plays each one exactly once,
 * - keeps a short interpolation buffer for the remote chef pose.
 *
 * It is deliberately free of DOM / WebGL / Three.js imports so it can be unit tested and reused
 * by the existing presentation layer through `OnlineSyncSink`:
 * - `onSnapshot` → apply `payload` through `Story16StageSceneBuilder.syncDynamicState` /
 *   `syncOtherChefHeldVisuals`.
 * - `onDelta` → merge the partial `payload` into the presentation model, then resync.
 * - `onGrip` / `onRelease` → hand and socket visuals only (no item spawn, no score change).
 * - `onEvent` → remaining effects (chop, serve, order, round end) exactly once.
 * - `onRemoteChefPose` → remote `actorRoot` position / rotation.
 *
 * Version rules:
 * - The first connection, a version mismatch (gap) and a reconnect all replace the state through
 *   `applyFullSnapshot`, which also resets the interpolation buffers.
 * - Deltas must chain exactly: `delta.baseVersion === confirmedVersion`. Duplicates and gaps are
 *   reported and never applied, so presentation cannot drift silently.
 * - Events are buffered until `confirmedVersion` is reached, deduped by `eventId` and `eventSeq`,
 *   and replayed once in (confirmedVersion, eventSeq) order.
 *
 * Wire-protocol mapping (kept out of this file so it compiles independently of `protocol.ts`):
 * an event's wire `eventVersion` becomes `eventSeq`, its `stateVersion` becomes `confirmedVersion`
 * (and `String(eventVersion)` is a safe `eventId`); a snapshot's `actors[].yawRad` becomes `yaw`
 * and `engineSnapshot` becomes `payload`.
 */

export interface OnlineChefPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface OnlineStateSnapshot {
  readonly matchEpoch: number;
  readonly version: number;
  /** Optional server tick; informational only (defaults to 0). */
  readonly serverTick?: number;
  readonly chefs: readonly OnlineChefPose[];
  /** Opaque story-1-6 snapshot (e.g. `Story16StateSnapshot`), forwarded to the sink unchanged. */
  readonly payload?: unknown;
  /**
   * Highest presentation-event sequence already reflected by this snapshot. When present, events
   * at or below it are never replayed after the snapshot.
   */
  readonly eventVersion?: number;
}

export interface OnlineStateDelta {
  readonly matchEpoch: number;
  /** Version this delta was built on top of. Must equal the current confirmed version. */
  readonly baseVersion: number;
  readonly version: number;
  readonly serverTick?: number;
  readonly chefs?: readonly OnlineChefPose[];
  /** Opaque partial story-1-6 update, forwarded to the sink unchanged. */
  readonly payload?: unknown;
}

export interface OnlineAuthoritativeState {
  readonly matchEpoch: number;
  readonly version: number;
  readonly serverTick: number;
  readonly chefs: readonly OnlineChefPose[];
}

export interface OnlinePresentationEvent {
  readonly eventId: string;
  readonly eventSeq: number;
  /** State version at which this effect becomes valid; played only once reached. */
  readonly confirmedVersion: number;
  /** `grip` / `release` are routed to the hand-socket callbacks, everything else to `onEvent`. */
  readonly kind: string;
  readonly actorId?: string;
  readonly matchEpoch?: number;
  readonly payload?: unknown;
}

export interface OnlineSyncSink {
  readonly onSnapshot?: (snapshot: OnlineStateSnapshot) => void;
  readonly onDelta?: (delta: OnlineStateDelta, state: OnlineAuthoritativeState) => void;
  readonly onEvent?: (event: OnlinePresentationEvent) => void;
  /** Hand / socket presentation only. Must not spawn items or change score. */
  readonly onGrip?: (event: OnlinePresentationEvent) => void;
  /** Hand / socket presentation only. Must not spawn items or change score. */
  readonly onRelease?: (event: OnlinePresentationEvent) => void;
  readonly onRemoteChefPose?: (pose: OnlineChefPose) => void;
}

export type OnlineDeltaStatus = 'applied' | 'duplicate' | 'gap' | 'wrong-match' | 'no-snapshot';

export interface OnlineDeltaResult {
  readonly status: OnlineDeltaStatus;
  /** True when the caller must request / wait for a full snapshot before applying more deltas. */
  readonly requiresFullSnapshot: boolean;
}

export interface OnlineSyncControllerOptions {
  readonly sink?: OnlineSyncSink;
  /** Render remote chefs this many ms behind the newest confirmed sample. Default 100. */
  readonly interpolationDelayMs?: number;
  /** Sample jumps farther than this snap instead of interpolating. Default 3 (world units). */
  readonly teleportDistance?: number;
  /** Buffered pose samples kept per chef. Default 32. */
  readonly maxSamplesPerChef?: number;
  /** Remembered event ids / seqs for dedupe. Default 512. */
  readonly eventHistoryLimit?: number;
  /** Hard cap on events waiting for their confirmed version. Default 256. */
  readonly maxPendingEvents?: number;
}

interface PoseSample {
  readonly t: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

const TAU = Math.PI * 2;

function normalizeAngle(radians: number): number {
  return (((radians + Math.PI) % TAU) + TAU) % TAU - Math.PI;
}

/** Shortest-arc yaw interpolation; a raw lerp would spin across ±π. */
function lerpAngle(from: number, to: number, alpha: number): number {
  return normalizeAngle(from + normalizeAngle(to - from) * alpha);
}

function isValidPose(pose: OnlineChefPose): boolean {
  return (
    typeof pose.actorId === 'string' &&
    pose.actorId.length > 0 &&
    Number.isFinite(pose.x) &&
    Number.isFinite(pose.z) &&
    Number.isFinite(pose.yaw)
  );
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function poseFrom(actorId: string, sample: PoseSample): OnlineChefPose {
  return { actorId, x: sample.x, z: sample.z, yaw: sample.yaw };
}

export class OnlineSyncController {
  private readonly sink: OnlineSyncSink;
  private interpolationDelayMs: number;
  private readonly teleportDistance: number;
  private readonly maxSamplesPerChef: number;
  private readonly eventHistoryLimit: number;
  private readonly maxPendingEvents: number;

  private matchEpoch = 0;
  /** -1 until the first full snapshot is applied. */
  private confirmedVersion = -1;
  private serverTick = 0;
  private nowMs = 0;
  /** Highest event sequence already reflected by a snapshot; -1 when the snapshot omits it. */
  private eventWatermark = -1;

  private readonly chefs = new Map<string, OnlineChefPose>();
  private readonly poseBuffers = new Map<string, PoseSample[]>();
  private pendingEvents: OnlinePresentationEvent[] = [];
  private readonly seenEventIds = new Set<string>();
  private readonly seenEventSeqs = new Set<number>();
  private readonly seenEventOrder: Array<{ readonly id: string; readonly seq: number }> = [];

  constructor(options: OnlineSyncControllerOptions = {}) {
    this.sink = options.sink ?? {};
    this.interpolationDelayMs = Math.max(0, finiteOr(options.interpolationDelayMs, 100));
    this.teleportDistance = Math.max(0, finiteOr(options.teleportDistance, 3));
    this.maxSamplesPerChef = Math.max(2, Math.floor(finiteOr(options.maxSamplesPerChef, 32)));
    this.eventHistoryLimit = Math.max(1, Math.floor(finiteOr(options.eventHistoryLimit, 512)));
    this.maxPendingEvents = Math.max(1, Math.floor(finiteOr(options.maxPendingEvents, 256)));
  }

  /**
   * First connection / reconnect / version mismatch: replaces the authoritative state and resets
   * every interpolation buffer to the snapshot pose. Pending events are dropped because the
   * snapshot already represents their result; within a match the dedupe history is kept so none
   * is replayed, and it is cleared when the match epoch changes.
   */
  public applyFullSnapshot(snapshot: OnlineStateSnapshot, receivedAtMs?: number): void {
    this.nowMs = receivedAtMs ?? this.nowMs;
    const sameMatch = this.confirmedVersion >= 0 && snapshot.matchEpoch === this.matchEpoch;
    const snapshotEventVersion =
      typeof snapshot.eventVersion === 'number' && Number.isFinite(snapshot.eventVersion)
        ? snapshot.eventVersion
        : null;

    this.matchEpoch = snapshot.matchEpoch;
    this.confirmedVersion = snapshot.version;
    this.serverTick = snapshot.serverTick ?? 0;
    if (!sameMatch) {
      // New match: event ids/sequences restart, so the old dedupe history must not fence them.
      this.eventWatermark = snapshotEventVersion ?? -1;
      this.clearEventHistory();
    } else if (snapshotEventVersion !== null) {
      this.eventWatermark = Math.max(this.eventWatermark, snapshotEventVersion);
    }

    this.chefs.clear();
    this.poseBuffers.clear();
    this.pendingEvents = [];

    for (const chef of snapshot.chefs) {
      if (!isValidPose(chef)) continue;
      const pose: OnlineChefPose = {
        actorId: chef.actorId,
        x: chef.x,
        z: chef.z,
        yaw: normalizeAngle(chef.yaw),
      };
      this.chefs.set(pose.actorId, pose);
      this.poseBuffers.set(pose.actorId, [
        { t: this.nowMs, x: pose.x, z: pose.z, yaw: pose.yaw },
      ]);
    }

    this.sink.onSnapshot?.(snapshot);
  }

  /**
   * Applies one authoritative tick delta. Only a delta that chains from the confirmed version is
   * applied; duplicates are ignored and a gap asks the caller for a full snapshot instead of
   * guessing.
   */
  public applyDelta(delta: OnlineStateDelta, receivedAtMs?: number): OnlineDeltaResult {
    this.nowMs = receivedAtMs ?? this.nowMs;

    if (this.confirmedVersion < 0) {
      return { status: 'no-snapshot', requiresFullSnapshot: true };
    }
    if (delta.matchEpoch !== this.matchEpoch) {
      return { status: 'wrong-match', requiresFullSnapshot: true };
    }
    if (delta.version <= this.confirmedVersion) {
      return { status: 'duplicate', requiresFullSnapshot: false };
    }
    if (delta.baseVersion !== this.confirmedVersion) {
      return { status: 'gap', requiresFullSnapshot: true };
    }

    this.confirmedVersion = delta.version;
    if (typeof delta.serverTick === 'number' && Number.isFinite(delta.serverTick)) {
      this.serverTick = delta.serverTick;
    }

    for (const chef of delta.chefs ?? []) {
      if (!isValidPose(chef)) continue;
      const pose: OnlineChefPose = {
        actorId: chef.actorId,
        x: chef.x,
        z: chef.z,
        yaw: normalizeAngle(chef.yaw),
      };
      this.chefs.set(pose.actorId, pose);
      this.pushPoseSample(pose, this.nowMs);
    }

    this.sink.onDelta?.(delta, this.buildState());
    return { status: 'applied', requiresFullSnapshot: false };
  }

  /**
   * Buffers presentation events. Events already seen (same `eventId` or `eventSeq`) are ignored,
   * and events of another match are dropped. Returns how many were newly queued.
   */
  public enqueueEvents(events: readonly OnlinePresentationEvent[]): number {
    let queued = 0;
    for (const event of events) {
      if (!event || typeof event.eventId !== 'string' || event.eventId.length === 0) continue;
      if (!Number.isFinite(event.eventSeq) || !Number.isFinite(event.confirmedVersion)) continue;
      if (typeof event.matchEpoch === 'number' && event.matchEpoch !== this.matchEpoch) continue;
      if (event.eventSeq <= this.eventWatermark) continue;
      if (this.seenEventIds.has(event.eventId) || this.seenEventSeqs.has(event.eventSeq)) continue;

      this.rememberEvent(event);
      this.pendingEvents.push(event);
      queued += 1;
    }

    if (this.pendingEvents.length > this.maxPendingEvents) {
      this.pendingEvents.splice(0, this.pendingEvents.length - this.maxPendingEvents);
    }
    return queued;
  }

  /**
   * Plays every buffered event whose `confirmedVersion` has been reached, in
   * (confirmedVersion, eventSeq) order, exactly once. `grip` / `release` go to the hand-socket
   * callbacks only; every other kind goes to `onEvent`. Returns the number of events played.
   */
  public flushEvents(nowMs?: number): number {
    this.nowMs = nowMs ?? this.nowMs;
    if (this.confirmedVersion < 0 || this.pendingEvents.length === 0) return 0;

    const eligible = this.pendingEvents.filter(
      (event) => event.confirmedVersion <= this.confirmedVersion,
    );
    if (eligible.length === 0) return 0;

    eligible.sort(
      (a, b) => a.confirmedVersion - b.confirmedVersion || a.eventSeq - b.eventSeq,
    );
    this.pendingEvents = this.pendingEvents.filter((event) => !eligible.includes(event));

    for (const event of eligible) {
      if (event.kind === 'grip') {
        this.sink.onGrip?.(event);
      } else if (event.kind === 'release') {
        this.sink.onRelease?.(event);
      } else {
        this.sink.onEvent?.(event);
      }
    }
    return eligible.length;
  }

  /**
   * Frame tick: flush confirmed events, then sample every remote chef at
   * `nowMs - interpolationDelayMs`. Returns the interpolated poses in insertion order.
   */
  public update(nowMs: number): readonly OnlineChefPose[] {
    if (!Number.isFinite(nowMs)) return [];
    this.nowMs = nowMs;
    this.flushEvents(nowMs);

    const poses: OnlineChefPose[] = [];
    for (const actorId of this.poseBuffers.keys()) {
      const pose = this.getInterpolatedPose(actorId, nowMs);
      if (!pose) continue;
      poses.push(pose);
      this.sink.onRemoteChefPose?.(pose);
    }
    return poses;
  }

  /** Interpolated remote pose at `atMs`; the newest sample is used once the delay is exhausted. */
  public getInterpolatedPose(actorId: string, atMs: number = this.nowMs): OnlineChefPose | null {
    const buffer = this.poseBuffers.get(actorId);
    if (!buffer || buffer.length === 0) return null;

    const renderTime = atMs - this.interpolationDelayMs;
    const first = buffer[0];
    if (buffer.length === 1 || renderTime <= first.t) return poseFrom(actorId, first);

    const last = buffer[buffer.length - 1];
    if (renderTime >= last.t) return poseFrom(actorId, last);

    let index = 1;
    while (index < buffer.length && buffer[index].t < renderTime) index += 1;
    const before = buffer[index - 1];
    const after = buffer[index];
    const span = after.t - before.t;
    const alpha = span > 0 ? (renderTime - before.t) / span : 1;

    return {
      actorId,
      x: before.x + (after.x - before.x) * alpha,
      z: before.z + (after.z - before.z) * alpha,
      yaw: lerpAngle(before.yaw, after.yaw, alpha),
    };
  }

  public getConfirmedVersion(): number {
    return this.confirmedVersion;
  }

  public getMatchEpoch(): number {
    return this.matchEpoch;
  }

  public getPendingEventCount(): number {
    return this.pendingEvents.length;
  }

  /** Latest confirmed (not interpolated) pose for one chef. */
  public getChefPose(actorId: string): OnlineChefPose | null {
    return this.chefs.get(actorId) ?? null;
  }

  public getAuthoritativeState(): OnlineAuthoritativeState | null {
    return this.confirmedVersion < 0 ? null : this.buildState();
  }

  public getInterpolationDelayMs(): number {
    return this.interpolationDelayMs;
  }

  public setInterpolationDelayMs(ms: number): void {
    if (!Number.isFinite(ms)) return;
    this.interpolationDelayMs = Math.max(0, ms);
  }

  /** Full teardown for a new match: clears state, buffers, dedupe history and version fence. */
  public reset(): void {
    this.matchEpoch = 0;
    this.confirmedVersion = -1;
    this.serverTick = 0;
    this.nowMs = 0;
    this.eventWatermark = -1;
    this.chefs.clear();
    this.poseBuffers.clear();
    this.pendingEvents = [];
    this.clearEventHistory();
  }

  private buildState(): OnlineAuthoritativeState {
    return {
      matchEpoch: this.matchEpoch,
      version: this.confirmedVersion,
      serverTick: this.serverTick,
      chefs: [...this.chefs.values()],
    };
  }

  /**
   * Appends one confirmed pose sample. A jump beyond `teleportDistance`, a clock that moved
   * backwards or a brand new chef starts a fresh buffer so nothing interpolates across a
   * teleport.
   */
  private pushPoseSample(pose: OnlineChefPose, atMs: number): void {
    const buffer = this.poseBuffers.get(pose.actorId) ?? [];
    const last = buffer[buffer.length - 1];

    if (last && atMs === last.t) {
      buffer[buffer.length - 1] = { t: atMs, x: pose.x, z: pose.z, yaw: pose.yaw };
      this.poseBuffers.set(pose.actorId, buffer);
      return;
    }

    const jumped = last ? Math.hypot(pose.x - last.x, pose.z - last.z) > this.teleportDistance : false;
    if (!last || jumped || atMs < last.t) buffer.length = 0;
    buffer.push({ t: atMs, x: pose.x, z: pose.z, yaw: pose.yaw });
    if (buffer.length > this.maxSamplesPerChef) {
      buffer.splice(0, buffer.length - this.maxSamplesPerChef);
    }
    this.poseBuffers.set(pose.actorId, buffer);
  }

  private clearEventHistory(): void {
    this.seenEventIds.clear();
    this.seenEventSeqs.clear();
    this.seenEventOrder.length = 0;
  }

  private rememberEvent(event: OnlinePresentationEvent): void {
    this.seenEventIds.add(event.eventId);
    this.seenEventSeqs.add(event.eventSeq);
    this.seenEventOrder.push({ id: event.eventId, seq: event.eventSeq });

    while (this.seenEventOrder.length > this.eventHistoryLimit) {
      const oldest = this.seenEventOrder.shift();
      if (!oldest) break;
      this.seenEventIds.delete(oldest.id);
      this.seenEventSeqs.delete(oldest.seq);
    }
  }
}
