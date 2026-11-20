// Online two-player Story 1-6: authoritative room state machine.
//
// Wraps the existing Story16StateEngine unchanged (no copy of the kitchen rules): the engine stays
// the single authority for orders, cooking, items and score; this room adds what online play needs
// around it — seats bound to authenticated sessions, epoch/sequence fences, an idempotent command
// result cache, server-side movement with the existing MovementController/ChefDashState, the
// disconnect grace, and the split between confirmed state and presentation events.
//
// Transport-agnostic and synchronous: an adapter (HTTP/SSE pilot, later WebSocket) authenticates
// the session, forwards messages here and calls step(dt) on a fixed clock. No timers, no I/O.

import { parseChefAppearanceId, type ChefAppearanceId } from '../visual/chef/ChefVisual';
import { ChefDashState } from '../visual/movement/ChefDashState';
import { MovementController, type ActorTransformXZ, type StaticBoxXZ } from '../visual/movement/MovementController';
import { Story16StateEngine } from '../visual/story16/Story16StateEngine';
import { createDefaultStory16TestRuleModule } from '../visual/story16/story-1-6-config';
import type {
  IStory16RuleModule,
  Story16StageId,
  Story16StateSnapshot,
  Story16StationKind
} from '../visual/story16/story-1-6-types';
import {
  ONLINE_DEFAULT_RULE_PROFILE_ID,
  ONLINE_MAP_ID,
  ONLINE_PROTOCOL_VERSION,
  ONLINE_RECONNECT_GRACE_SECONDS_DEFAULT,
  ONLINE_RULE_PROFILES,
  ONLINE_SEAT_CHEF,
  ONLINE_SEATS,
  type OnlineActorState,
  type OnlineChefId,
  type OnlineCommandAck,
  type OnlineCommandOutcome,
  type OnlineFullSnapshot,
  type OnlineJoinRequest,
  type OnlineJoinResult,
  type OnlineKitchenCommand,
  type OnlineKitchenCommandKind,
  type OnlineMovementAck,
  type OnlineMovementFrame,
  type OnlinePresentationEvent,
  type OnlinePresentationEventKind,
  type OnlineReconnectResult,
  type OnlineRejectCode,
  type OnlineRoomCode,
  type OnlineRoomPhase,
  type OnlineRuleProfileId,
  type OnlineSeat,
  type OnlineSeatConnection,
  type OnlineSeatGrant,
  type OnlineSeatPublicState,
  type OnlineSessionId,
  type OnlineStateChange,
  type OnlineStepOutput
} from './protocol';

// ---------------------------------------------------------------------------------------------
// Tuning (same values as local Story 1-6 play; original values unmeasured)
// ---------------------------------------------------------------------------------------------

const MOVEMENT_TUNING = {
  moveSpeedUnitsPerSec: 3.8,
  carrySpeedUnitsPerSec: 3.3,
  turnSpeedRadPerSec: 15.0,
  chefRadius: 0.3
} as const;
/** Half extent of the other chef's blocking box (local Story 1-6 uses the same 0.28). */
const OTHER_CHEF_BODY_HALF = 0.28;
/** DEV: chef_2 starts this far to the side of the stage spawn (chef_1 on the spawn). */
const SECOND_CHEF_SPAWN_OFFSET_X_DEV = 0.9;
const DEFAULT_MAX_STEP_SECONDS = 0.1;
const DEFAULT_COMMAND_CACHE_LIMIT = 512;
/** Ticks a command may wait for its moveSeqFence movement frame before running anyway. */
const DEFAULT_FENCE_WAIT_TICKS = 6;
const EVENT_LOG_LIMIT = 512;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;

const COMMAND_KINDS: ReadonlySet<OnlineKitchenCommandKind> = new Set<OnlineKitchenCommandKind>([
  'interact',
  'chop',
  'throw',
  'start',
  'ready',
  'set_chef',
  'restart',
  'switch_chef'
]);

/** Surfaces a returned item may land on (never serve, trash, crate or plate return). */
const SAFE_RETURN_STATION_KINDS: readonly Story16StationKind[] = ['counter', 'chopping_board', 'stove_pot', 'sink'];
const SAFE_RETURN_ACTIONS: ReadonlySet<string> = new Set([
  'place_item_on_station',
  'place_on_board',
  'place_in_pot',
  'place_dirty_in_sink'
]);

export interface Story16OnlineRoomOptions {
  readonly roomCode: OnlineRoomCode;
  /** Authenticated session that created the room; only it can take P1. */
  readonly hostSessionId: OnlineSessionId;
  readonly ruleProfileId?: OnlineRuleProfileId;
  /** Defaults to the existing Story 1-6 TEST rule module. */
  readonly ruleModule?: IStory16RuleModule;
  readonly reconnectGraceSeconds?: number;
  readonly maxStepSeconds?: number;
  readonly commandCacheLimit?: number;
  readonly fenceWaitTicks?: number;
}

interface SeatRuntime {
  readonly seat: OnlineSeat;
  readonly actorId: OnlineChefId;
  sessionId: OnlineSessionId | null;
  connection: OnlineSeatConnection;
  connectionEpoch: number;
  inputStreamEpoch: number;
  lastMoveSeq: number;
  intentX: number;
  intentZ: number;
  dashRequested: boolean;
  dashing: boolean;
  ready: boolean;
  chefId: ChefAppearanceId;
  lastChefCommandSeq: number;
  graceStartedAt: number | null;
  readonly transform: ActorTransformXZ;
  readonly dash: ChefDashState;
}

interface QueuedCommand {
  readonly seat: SeatRuntime;
  readonly command: OnlineKitchenCommand;
  readonly connectionEpoch: number;
  readonly receivedIndex: number;
  waitedTicks: number;
}

interface SeatCommandCache {
  readonly results: Map<number, OnlineCommandAck>;
  evictedThroughSeq: number;
}

interface DraftEvent {
  readonly kind: OnlinePresentationEventKind;
  readonly actorId: OnlineChefId | null;
  readonly stationId: string | null;
  readonly detail: Readonly<Record<string, string | number | boolean | null>>;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Engine interaction action → presentation event kind (visual only). */
function eventKindForAction(action: string): OnlinePresentationEventKind {
  switch (action) {
    case 'pickup_ingredient':
    case 'pickup_plate':
    case 'pickup_dirty_plate':
    case 'scoop_cooked_rice':
      return 'grip';
    case 'place_on_board':
    case 'place_in_pot':
    case 'place_dirty_in_sink':
    case 'add_to_plate':
    case 'place_item_on_station':
      return 'release';
    case 'served_order':
      return 'serve';
    case 'trashed':
      return 'trash';
    default:
      return 'reject';
  }
}

export function generateStory16RoomCode(random: () => number = Math.random): OnlineRoomCode {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const r = random();
    const index = Math.min(ROOM_CODE_ALPHABET.length - 1, Math.max(0, Math.floor((Number.isFinite(r) ? r : 0) * ROOM_CODE_ALPHABET.length)));
    code += ROOM_CODE_ALPHABET[index];
  }
  return code;
}

export class Story16OnlineRoom {
  public readonly roomCode: OnlineRoomCode;
  public readonly hostSessionId: OnlineSessionId;
  public readonly ruleProfileId: OnlineRuleProfileId;

  private readonly engine: Story16StateEngine;
  private readonly reconnectGraceSeconds: number;
  private readonly maxStepSeconds: number;
  private readonly commandCacheLimit: number;
  private readonly fenceWaitTicks: number;
  private readonly seats: Readonly<Record<OnlineSeat, SeatRuntime>>;

  private roomPhase: OnlineRoomPhase = 'LOBBY';
  private matchEpoch = 1;
  private nextConnectionEpoch = 1;
  private stateVersion = 1;
  private eventVersion = 0;
  private serverTimeSeconds = 0;
  private receivedCounter = 0;
  /** P1's grace expired: once no match is running the room closes (P1 owns start/restart). */
  private hostDeparted = false;

  private readonly queue: QueuedCommand[] = [];
  /** matchEpoch → seat → settled results. Only the current and previous match are kept. */
  private readonly commandCaches = new Map<number, Map<OnlineSeat, SeatCommandCache>>();
  /** Final acks settled since the last step output (queued commands and immediate rule rejections). */
  private readonly settledOutbox: OnlineCommandAck[] = [];
  private readonly draftEvents: DraftEvent[] = [];
  private readonly eventLog: OnlinePresentationEvent[] = [];

  /** Last committed signatures for state-change diffs. */
  private readonly engineSignatures = new Map<string, string>();
  private seatsSignature = '';
  private actorsSignature = '';
  private lastStage: Story16StageId;

  constructor(options: Story16OnlineRoomOptions) {
    this.roomCode = options.roomCode;
    this.hostSessionId = options.hostSessionId;
    this.ruleProfileId = options.ruleProfileId ?? ONLINE_DEFAULT_RULE_PROFILE_ID;
    this.reconnectGraceSeconds =
      isFiniteNumber(options.reconnectGraceSeconds) && options.reconnectGraceSeconds >= 0
        ? options.reconnectGraceSeconds
        : ONLINE_RECONNECT_GRACE_SECONDS_DEFAULT;
    this.maxStepSeconds =
      isFiniteNumber(options.maxStepSeconds) && options.maxStepSeconds > 0
        ? options.maxStepSeconds
        : DEFAULT_MAX_STEP_SECONDS;
    this.commandCacheLimit =
      isPositiveInteger(options.commandCacheLimit) ? options.commandCacheLimit : DEFAULT_COMMAND_CACHE_LIMIT;
    this.fenceWaitTicks =
      isNonNegativeInteger(options.fenceWaitTicks) ? options.fenceWaitTicks : DEFAULT_FENCE_WAIT_TICKS;

    // The existing engine runs every kitchen rule; online uses exactly chef_1 / chef_2.
    this.engine = new Story16StateEngine(options.ruleModule ?? createDefaultStory16TestRuleModule());
    this.engine.configureActors([ONLINE_SEAT_CHEF.P1, ONLINE_SEAT_CHEF.P2]);
    this.lastStage = this.engine.getStage();

    const makeSeat = (seat: OnlineSeat): SeatRuntime => ({
      seat,
      actorId: ONLINE_SEAT_CHEF[seat],
      sessionId: null,
      connection: 'empty',
      connectionEpoch: 0,
      inputStreamEpoch: 0,
      lastMoveSeq: 0,
      intentX: 0,
      intentZ: 0,
      dashRequested: false,
      dashing: false,
      ready: false,
      chefId: 'default',
      lastChefCommandSeq: 0,
      graceStartedAt: null,
      transform: { x: 0, z: 0, yawRad: 0, speedUnitsPerSec: 0, isMoving: false },
      dash: new ChefDashState()
    });
    this.seats = { P1: makeSeat('P1'), P2: makeSeat('P2') };
    this.placeChefsAtSpawn();
    this.commitSignatures();
  }

  // -------------------------------------------------------------------------------------------
  // Read-only views
  // -------------------------------------------------------------------------------------------

  public getRoomPhase(): OnlineRoomPhase {
    return this.roomPhase;
  }

  public getMatchEpoch(): number {
    return this.matchEpoch;
  }

  public getStateVersion(): number {
    return this.stateVersion;
  }

  public getSeatOf(sessionId: OnlineSessionId): OnlineSeat | null {
    return this.seatForSession(sessionId)?.seat ?? null;
  }

  public getFullSnapshot(): OnlineFullSnapshot {
    return {
      type: 'full_snapshot',
      protocolVersion: ONLINE_PROTOCOL_VERSION,
      version: this.stateVersion,
      matchEpoch: this.matchEpoch,
      roomCode: this.roomCode,
      roomPhase: this.roomPhase,
      mapId: ONLINE_MAP_ID,
      ruleProfileId: this.ruleProfileId,
      seats: this.publicSeats(),
      engineSnapshot: this.engine.getSnapshot(),
      actors: this.actorStates(),
      eventVersion: this.eventVersion,
      serverTimeSeconds: round3(this.serverTimeSeconds)
    };
  }

  /** Stored final result of one command of this session's seat (null if unknown or still queued). */
  public getCommandResult(
    sessionId: OnlineSessionId,
    matchEpoch: number,
    commandSeq: number
  ): OnlineCommandAck | null {
    const seat = this.seatForSession(sessionId);
    if (!seat) return null;
    const stored = this.commandCacheFor(matchEpoch, seat.seat, false)?.results.get(commandSeq);
    return stored ? { ...stored, duplicate: true } : null;
  }

  /** Presentation events after `eventVersion` that are still in the bounded log. */
  public getEventsSince(eventVersion: number): readonly OnlinePresentationEvent[] {
    return this.eventLog.filter((event) => event.eventVersion > eventVersion);
  }

  // -------------------------------------------------------------------------------------------
  // Seats: join / disconnect / reconnect
  // -------------------------------------------------------------------------------------------

  public join(sessionId: OnlineSessionId, request: OnlineJoinRequest): OnlineJoinResult {
    if (this.roomPhase === 'CLOSED') return this.joinRejected('ROOM_CLOSED', '방이 닫혔습니다.');
    if (typeof sessionId !== 'string' || sessionId.length === 0) {
      return this.joinRejected('UNKNOWN_SESSION', '인증된 세션이 없습니다.');
    }
    if (!request || request.protocolVersion !== ONLINE_PROTOCOL_VERSION) {
      return this.joinRejected('PROTOCOL_MISMATCH', `프로토콜 버전 ${ONLINE_PROTOCOL_VERSION}이 필요합니다.`);
    }
    if (request.mapId !== ONLINE_MAP_ID) {
      return this.joinRejected('MAP_MISMATCH', `이 방의 맵은 ${ONLINE_MAP_ID}입니다.`);
    }
    if (request.ruleProfileId !== this.ruleProfileId || !(request.ruleProfileId in ONLINE_RULE_PROFILES)) {
      return this.joinRejected('PROFILE_MISMATCH', `이 방의 규칙 프로필은 ${this.ruleProfileId}입니다.`);
    }

    // Same authenticated session again: resume its own seat (never a second seat).
    const existing = this.seatForSession(sessionId);
    if (existing) {
      const resumed = this.handleReconnect(sessionId);
      if (!resumed.ok) return this.joinRejected(resumed.reason, resumed.message);
      return { ok: true, grant: resumed.result.grant, snapshot: resumed.result.snapshot };
    }

    const p1Free = this.seats.P1.sessionId === null;
    const p2Free = this.seats.P2.sessionId === null;
    let target: SeatRuntime | null = null;
    if (sessionId === this.hostSessionId && p1Free) target = this.seats.P1;
    else if (p2Free) target = this.seats.P2;
    if (!target) {
      return this.joinRejected('ROOM_FULL', '이 방은 2명이 모두 참가했습니다.');
    }
    if (this.roomPhase !== 'LOBBY') {
      return this.joinRejected('MATCH_IN_PROGRESS', '진행 중인 판에는 다음 판부터 참가할 수 있습니다.');
    }

    target.sessionId = sessionId;
    target.ready = false;
    target.chefId = parseChefAppearanceId(request.chefId) ?? 'default';
    const grant = this.openConnection(target, false);
    this.draft('seat_joined', target.actorId, null, { seat: target.seat });
    return { ok: true, grant, snapshot: this.getFullSnapshot() };
  }

  /**
   * Connection dropped: input is neutralised at once (no stick, no dash, queued commands of the old
   * connection are settled as CONNECTION_LOST). Seat and held item are kept for the grace period.
   */
  public handleDisconnect(sessionId: OnlineSessionId): boolean {
    const seat = this.seatForSession(sessionId);
    if (!seat || seat.connection !== 'connected') return false;
    seat.connection = 'grace';
    seat.graceStartedAt = this.serverTimeSeconds;
    this.neutraliseInput(seat);
    this.dropQueuedCommands(seat, 'CONNECTION_LOST', '연결이 끊겨 처리하지 않은 명령입니다.');
    if (this.roomPhase === 'LOBBY') seat.ready = false;
    this.draft('seat_disconnected', seat.actorId, null, {
      seat: seat.seat,
      graceSeconds: this.reconnectGraceSeconds
    });
    return true;
  }

  /**
   * Same-process return within the grace: new connectionEpoch and inputStreamEpoch, full snapshot,
   * and the final results of this seat's commands. Anything queued from the previous connection is
   * settled as CONNECTION_LOST instead of being replayed.
   */
  public handleReconnect(
    sessionId: OnlineSessionId
  ):
    | { readonly ok: true; readonly result: OnlineReconnectResult }
    | { readonly ok: false; readonly reason: OnlineRejectCode; readonly message: string } {
    if (this.roomPhase === 'CLOSED') return { ok: false, reason: 'ROOM_CLOSED', message: '방이 닫혔습니다.' };
    const seat = this.seatForSession(sessionId);
    if (!seat) return { ok: false, reason: 'UNKNOWN_SESSION', message: '이 방의 좌석이 없는 세션입니다.' };
    if (seat.connection === 'expired') {
      return { ok: false, reason: 'RECONNECT_GRACE_EXPIRED', message: '재접속 유예 시간이 지났습니다.' };
    }
    const wasGrace = seat.connection === 'grace';
    // A second tab/connection of the same session supersedes the old one.
    this.dropQueuedCommands(seat, 'CONNECTION_LOST', '이전 연결의 명령은 다시 실행하지 않습니다.');
    this.neutraliseInput(seat);
    seat.graceStartedAt = null;
    const grant = this.openConnection(seat, true);
    this.draft('seat_reconnected', seat.actorId, null, { seat: seat.seat, fromGrace: wasGrace });
    const cache = this.commandCacheFor(this.matchEpoch, seat.seat, false);
    const settledCommands = cache
      ? [...cache.results.values()].sort((a, b) => a.commandSeq - b.commandSeq).map((ack) => ({ ...ack, duplicate: true }))
      : [];
    return { ok: true, result: { grant, snapshot: this.getFullSnapshot(), settledCommands } };
  }

  /** Disposes the room: no further input is accepted. */
  public close(): void {
    if (this.roomPhase === 'CLOSED') return;
    this.roomPhase = 'CLOSED';
    for (const seat of ONLINE_SEATS.map((id) => this.seats[id])) {
      this.neutraliseInput(seat);
      this.dropQueuedCommands(seat, 'ROOM_CLOSED', '방이 닫혔습니다.');
    }
  }

  // -------------------------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------------------------

  /** Stores the newest movement intent of the session's seat (applied on the next step). */
  public submitMovement(sessionId: OnlineSessionId, frame: OnlineMovementFrame): OnlineMovementAck {
    const seat = this.seatForSession(sessionId);
    const reject = (reason: OnlineRejectCode): OnlineMovementAck => ({
      type: 'move_ack',
      accepted: false,
      reason,
      inputStreamEpoch: seat?.inputStreamEpoch ?? 0,
      lastAppliedMoveSeq: seat?.lastMoveSeq ?? 0
    });
    if (this.roomPhase === 'CLOSED') return reject('ROOM_CLOSED');
    if (!seat) return reject('UNKNOWN_SESSION');
    if (
      !frame ||
      (frame.type !== undefined && frame.type !== 'move') ||
      !isNonNegativeInteger(frame.matchEpoch) ||
      !isNonNegativeInteger(frame.connectionEpoch) ||
      !isNonNegativeInteger(frame.inputStreamEpoch) ||
      !isPositiveInteger(frame.moveSeq) ||
      !isFiniteNumber(frame.dx) ||
      !isFiniteNumber(frame.dz)
    ) {
      return reject('INVALID_PAYLOAD');
    }
    if (seat.connection !== 'connected') return reject('CONNECTION_LOST');
    if (frame.matchEpoch !== this.matchEpoch || frame.connectionEpoch !== seat.connectionEpoch) {
      return reject('STALE_EPOCH');
    }
    if (frame.inputStreamEpoch < seat.inputStreamEpoch) return reject('STALE_EPOCH');
    if (frame.inputStreamEpoch > seat.inputStreamEpoch) this.adoptInputStream(seat, frame.inputStreamEpoch);
    if (frame.moveSeq <= seat.lastMoveSeq) return reject('STALE_SEQUENCE');

    seat.lastMoveSeq = frame.moveSeq;
    const mag = Math.hypot(frame.dx, frame.dz);
    const scale = mag > 1 ? 1 / mag : 1;
    seat.intentX = frame.dx * scale;
    seat.intentZ = frame.dz * scale;
    if (frame.dash === true && this.roomPhase === 'PLAYING') seat.dashRequested = true;
    return {
      type: 'move_ack',
      accepted: true,
      reason: null,
      inputStreamEpoch: seat.inputStreamEpoch,
      lastAppliedMoveSeq: seat.lastMoveSeq
    };
  }

  /**
   * Validates the envelope (session → seat, actor, epochs, sequence) and queues the command for the
   * next step. A commandSeq that was already settled returns the stored result only (duplicate).
   * Envelope rejections are not cached, so a corrected resend with the same commandSeq can still run.
   */
  public submitCommand(sessionId: OnlineSessionId, command: OnlineKitchenCommand): OnlineCommandAck {
    const seat = this.seatForSession(sessionId);
    const kind: OnlineKitchenCommandKind =
      command && COMMAND_KINDS.has(command.kind) ? command.kind : 'interact';
    const seq = command && isPositiveInteger(command.commandSeq) ? command.commandSeq : 0;
    const envelopeReject = (reason: OnlineRejectCode): OnlineCommandAck => ({
      type: 'command_ack',
      seat: seat?.seat ?? 'P1',
      actorId: seat?.actorId ?? ONLINE_SEAT_CHEF.P1,
      matchEpoch: command && isNonNegativeInteger(command.matchEpoch) ? command.matchEpoch : this.matchEpoch,
      commandSeq: seq,
      kind,
      status: 'rejected',
      duplicate: false,
      reason,
      outcome: null,
      stateVersion: this.stateVersion
    });

    if (this.roomPhase === 'CLOSED') return envelopeReject('ROOM_CLOSED');
    if (!seat) return envelopeReject('UNKNOWN_SESSION');
    if (
      !command ||
      (command.type !== undefined && command.type !== 'command') ||
      !COMMAND_KINDS.has(command.kind) ||
      !isPositiveInteger(command.commandSeq) ||
      !isNonNegativeInteger(command.matchEpoch) ||
      !isNonNegativeInteger(command.connectionEpoch) ||
      !isNonNegativeInteger(command.inputStreamEpoch) ||
      (command.moveSeqFence !== undefined && !isNonNegativeInteger(command.moveSeqFence))
    ) {
      return envelopeReject('INVALID_PAYLOAD');
    }
    // The seat comes from the authenticated session only; a foreign actorId is never executed.
    if (command.actorId !== seat.actorId) return envelopeReject('SEAT_SPOOF_REJECTED');

    // Idempotency: an already settled (or still queued) commandSeq never runs twice.
    const cached = this.commandCacheFor(command.matchEpoch, seat.seat, false)?.results.get(command.commandSeq);
    if (cached) return { ...cached, duplicate: true };
    const queuedAck = (duplicate: boolean): OnlineCommandAck => ({
      ...envelopeReject('INVALID_PAYLOAD'),
      status: 'queued',
      reason: null,
      duplicate,
      stateVersion: 0
    });
    if (
      this.queue.some(
        (entry) =>
          entry.seat === seat &&
          entry.command.matchEpoch === command.matchEpoch &&
          entry.command.commandSeq === command.commandSeq
      )
    ) {
      return queuedAck(true);
    }

    if (command.matchEpoch !== this.matchEpoch) return envelopeReject('STALE_EPOCH');
    if (seat.connection !== 'connected') return envelopeReject('CONNECTION_LOST');
    if (command.connectionEpoch !== seat.connectionEpoch) return envelopeReject('STALE_EPOCH');
    if (command.inputStreamEpoch < seat.inputStreamEpoch) return envelopeReject('STALE_EPOCH');
    if (command.inputStreamEpoch > seat.inputStreamEpoch) this.adoptInputStream(seat, command.inputStreamEpoch);
    const cache = this.commandCacheFor(this.matchEpoch, seat.seat, true)!;
    if (command.commandSeq <= cache.evictedThroughSeq) return envelopeReject('STALE_SEQUENCE');

    // Online two-player never swaps chefs (solo V).
    if (command.kind === 'switch_chef') {
      const ack = this.settle(seat, command, 'rejected', 'SOLO_SWITCH_FORBIDDEN', null);
      this.draft('reject', seat.actorId, null, { reason: 'SOLO_SWITCH_FORBIDDEN', commandSeq: command.commandSeq });
      return ack;
    }

    this.queue.push({
      seat,
      command,
      connectionEpoch: seat.connectionEpoch,
      receivedIndex: (this.receivedCounter += 1),
      waitedTicks: 0
    });
    return queuedAck(false);
  }

  // -------------------------------------------------------------------------------------------
  // Fixed step
  // -------------------------------------------------------------------------------------------

  /**
   * One fixed simulation step: movement (both seats, P1 then P2) → queued commands in arrival order
   * → engine tick → grace expiry → one committed state change, the acks settled since the last step
   * and the presentation events of this step.
   */
  public step(dtSeconds: number): OnlineStepOutput {
    const dt =
      this.roomPhase === 'CLOSED' || !isFiniteNumber(dtSeconds) || dtSeconds <= 0
        ? 0
        : Math.min(dtSeconds, this.maxStepSeconds);
    this.serverTimeSeconds += dt;

    if (this.roomPhase === 'PLAYING' && dt > 0) {
      for (const id of ONLINE_SEATS) this.stepSeatMovement(this.seats[id], dt);
    }

    this.processQueue();

    if (this.roomPhase !== 'CLOSED' && dt > 0) {
      this.engine.tick(dt);
      this.afterEngineTick();
    }

    this.expireGraceSeats();

    // Commit: one state change (if anything changed), then stamp acks/events with that version.
    const stateChange = this.commitStateChange();
    const acks = this.settledOutbox.splice(0).map((ack) => ({ ...ack, stateVersion: this.stateVersion }));
    for (const ack of acks) {
      const cache = this.commandCacheFor(ack.matchEpoch, ack.seat, false);
      if (cache?.results.has(ack.commandSeq)) cache.results.set(ack.commandSeq, ack);
    }
    const events = this.draftEvents.splice(0).map((draft) => this.finaliseEvent(draft));
    return { stateVersion: this.stateVersion, stateChange, acks, events };
  }

  // -------------------------------------------------------------------------------------------
  // Internals: seats & connections
  // -------------------------------------------------------------------------------------------

  private seatForSession(sessionId: OnlineSessionId): SeatRuntime | null {
    if (typeof sessionId !== 'string' || sessionId.length === 0) return null;
    for (const id of ONLINE_SEATS) {
      if (this.seats[id].sessionId === sessionId) return this.seats[id];
    }
    return null;
  }

  private openConnection(seat: SeatRuntime, reconnected: boolean): OnlineSeatGrant {
    seat.connection = 'connected';
    seat.connectionEpoch = this.nextConnectionEpoch;
    this.nextConnectionEpoch += 1;
    seat.lastChefCommandSeq = 0;
    // New connection: the move fence restarts (old frames are cut off by connectionEpoch). The
    // stream epoch is kept; a client that moves to a higher one is adopted on its first packet.
    seat.lastMoveSeq = 0;
    return {
      roomCode: this.roomCode,
      seat: seat.seat,
      actorId: seat.actorId,
      matchEpoch: this.matchEpoch,
      connectionEpoch: seat.connectionEpoch,
      inputStreamEpoch: seat.inputStreamEpoch,
      reconnected
    };
  }

  private adoptInputStream(seat: SeatRuntime, inputStreamEpoch: number): void {
    seat.inputStreamEpoch = inputStreamEpoch;
    seat.lastMoveSeq = 0;
    seat.intentX = 0;
    seat.intentZ = 0;
    seat.dashRequested = false;
  }

  private neutraliseInput(seat: SeatRuntime): void {
    seat.intentX = 0;
    seat.intentZ = 0;
    seat.dashRequested = false;
    seat.dashing = false;
    seat.dash.cancel();
    seat.transform.speedUnitsPerSec = 0;
    seat.transform.isMoving = false;
  }

  private dropQueuedCommands(seat: SeatRuntime, reason: OnlineRejectCode, message: string): void {
    const dropped = this.queue.filter((entry) => entry.seat === seat);
    if (dropped.length === 0) return;
    const kept = this.queue.filter((entry) => entry.seat !== seat);
    this.queue.length = 0;
    this.queue.push(...kept);
    for (const entry of dropped.sort((a, b) => a.receivedIndex - b.receivedIndex)) {
      this.settle(seat, entry.command, 'rejected', reason, this.outcome(seat, entry.command, 'none', null, message, 0, null));
    }
  }

  private expireGraceSeats(): void {
    for (const id of ONLINE_SEATS) {
      const seat = this.seats[id];
      if (seat.connection !== 'grace' || seat.graceStartedAt === null) continue;
      if (this.serverTimeSeconds - seat.graceStartedAt < this.reconnectGraceSeconds) continue;
      // Exactly once per disconnect: the state leaves 'grace' here.
      seat.connection = 'expired';
      seat.graceStartedAt = null;
      seat.ready = false;
      this.returnHeldItem(seat);
      if (seat.seat === 'P1') this.hostDeparted = true;
      this.draft('seat_expired', seat.actorId, null, { seat: seat.seat });
      if (this.roomPhase === 'LOBBY') this.releaseSeat(seat);
    }
    this.closeIfHostGone();
  }

  /** Expired seats free up only outside a running match (next match takes a new player). */
  private releaseSeat(seat: SeatRuntime): void {
    seat.sessionId = null;
    seat.connection = 'empty';
    seat.ready = false;
    seat.chefId = 'default';
    this.neutraliseInput(seat);
  }

  /**
   * The host owns start/restart: after P1's grace expired the running match may finish for P2, but
   * outside a running match (lobby / result screen) the room closes.
   */
  private closeIfHostGone(): void {
    if (this.hostDeparted && this.roomPhase !== 'PLAYING' && this.roomPhase !== 'CLOSED') this.close();
  }

  /**
   * Grace expired with an item in hand: put it down once on the nearest free safe surface through
   * the engine's own placement path (never serve, trash, crate or plate return). If no surface is
   * free the item stays in the hand and an event reports it.
   */
  private returnHeldItem(seat: SeatRuntime): void {
    const held = this.engine.getHeldItemFor(seat.actorId);
    if (!held) return;
    const snapshot = this.engine.getSnapshot();
    const occupied = new Map(snapshot.stations.map((st) => [st.stationId, st]));
    const candidates = this.engine
      .getActiveLayout()
      .stations.filter((spec) => {
        if (!SAFE_RETURN_STATION_KINDS.includes(spec.kind)) return false;
        const state = occupied.get(spec.stationId);
        return !state?.itemOnSurface && !state?.cookingState;
      })
      .sort(
        (a, b) =>
          Math.hypot(a.position[0] - seat.transform.x, a.position[2] - seat.transform.z) -
          Math.hypot(b.position[0] - seat.transform.x, b.position[2] - seat.transform.z)
      );
    for (const spec of candidates) {
      const result = this.engine.interactAtPositionAs(seat.actorId, spec.position[0], spec.position[2], 0);
      if (result.ok && SAFE_RETURN_ACTIONS.has(result.action) && !this.engine.getHeldItemFor(seat.actorId)) {
        this.draft('items_returned', seat.actorId, result.stationId, { action: result.action, returned: true });
        return;
      }
    }
    this.draft('items_returned', seat.actorId, null, { returned: false, reason: 'no_free_safe_surface' });
  }

  // -------------------------------------------------------------------------------------------
  // Internals: movement
  // -------------------------------------------------------------------------------------------

  private placeChefsAtSpawn(): void {
    const layout = this.engine.getActiveLayout();
    const [sx, sz] = layout.initialSpawnXZ;
    const controller = this.movementControllerFor(null, false);
    const place = (seat: SeatRuntime, x: number): void => {
      seat.transform.x = x;
      seat.transform.z = sz;
      seat.transform.yawRad = 0;
      seat.transform.speedUnitsPerSec = 0;
      seat.transform.isMoving = false;
      controller.resolveCollisions(seat.transform);
      seat.dash.reset();
      seat.dashing = false;
    };
    place(this.seats.P1, sx);
    place(this.seats.P2, sx + SECOND_CHEF_SPAWN_OFFSET_X_DEV);
  }

  private movementControllerFor(self: SeatRuntime | null, includeOtherChefs = true): MovementController {
    const layout = this.engine.getActiveLayout();
    const obstacles: StaticBoxXZ[] = [...layout.colliders];
    for (const id of ONLINE_SEATS) {
      const other = this.seats[id];
      if (!includeOtherChefs || other === self || other.sessionId === null) continue;
      obstacles.push({
        id: `online_chef_body_${other.actorId}`,
        minX: other.transform.x - OTHER_CHEF_BODY_HALF,
        maxX: other.transform.x + OTHER_CHEF_BODY_HALF,
        minZ: other.transform.z - OTHER_CHEF_BODY_HALF,
        maxZ: other.transform.z + OTHER_CHEF_BODY_HALF
      });
    }
    return new MovementController({
      ...MOVEMENT_TUNING,
      boundsMinXZ: layout.boundsMinXZ,
      boundsMaxXZ: layout.boundsMaxXZ,
      obstacles
    });
  }

  /** World-space intent (dx, dz) through the existing controller with camera yaw 0. */
  private stepSeatMovement(seat: SeatRuntime, dt: number): void {
    if (seat.sessionId === null) return;
    const live = seat.connection === 'connected';
    const controller = this.movementControllerFor(seat);
    const carrying = this.engine.getHeldItemFor(seat.actorId) !== null;
    if (live && seat.dashRequested) {
      seat.dashRequested = false;
      if (seat.dash.start(seat.transform.yawRad)) {
        this.draft('dash', seat.actorId, null, {});
      }
    }
    const frame = seat.dash.advance(dt);
    seat.dashing = frame.dashSeconds > 0;
    if (frame.dashSeconds > 0) {
      controller.step(
        seat.transform,
        frame.worldDirectionX,
        -frame.worldDirectionZ,
        0,
        carrying,
        frame.dashSeconds,
        frame.speedMultiplier
      );
    }
    const walkSeconds = frame.walkSeconds;
    if (walkSeconds > 0) {
      const ix = live ? seat.intentX : 0;
      const iz = live ? seat.intentZ : 0;
      controller.step(seat.transform, ix, -iz, 0, carrying, walkSeconds, 1);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Internals: commands
  // -------------------------------------------------------------------------------------------

  private commandCacheFor(matchEpoch: number, seat: OnlineSeat, create: boolean): SeatCommandCache | null {
    let byEpoch = this.commandCaches.get(matchEpoch);
    if (!byEpoch) {
      if (!create) return null;
      byEpoch = new Map();
      this.commandCaches.set(matchEpoch, byEpoch);
      // Keep only the current and previous match.
      for (const epoch of [...this.commandCaches.keys()]) {
        if (epoch < matchEpoch - 1) this.commandCaches.delete(epoch);
      }
    }
    let cache = byEpoch.get(seat);
    if (!cache) {
      if (!create) return null;
      cache = { results: new Map(), evictedThroughSeq: 0 };
      byEpoch.set(seat, cache);
    }
    return cache;
  }

  /** Records the final result of a command exactly once and queues it for the next step output. */
  private settle(
    seat: SeatRuntime,
    command: OnlineKitchenCommand,
    status: 'applied' | 'rejected',
    reason: OnlineRejectCode | null,
    outcome: OnlineCommandOutcome | null
  ): OnlineCommandAck {
    const ack: OnlineCommandAck = {
      type: 'command_ack',
      seat: seat.seat,
      actorId: seat.actorId,
      matchEpoch: command.matchEpoch,
      commandSeq: command.commandSeq,
      kind: command.kind,
      status,
      duplicate: false,
      reason,
      outcome,
      stateVersion: this.stateVersion
    };
    const cache = this.commandCacheFor(command.matchEpoch, seat.seat, true)!;
    if (cache.results.has(command.commandSeq)) return { ...cache.results.get(command.commandSeq)!, duplicate: true };
    cache.results.set(command.commandSeq, ack);
    while (cache.results.size > this.commandCacheLimit) {
      const oldest = Math.min(...cache.results.keys());
      cache.results.delete(oldest);
      cache.evictedThroughSeq = Math.max(cache.evictedThroughSeq, oldest);
    }
    this.settledOutbox.push(ack);
    return ack;
  }

  private outcome(
    seat: SeatRuntime,
    command: OnlineKitchenCommand,
    action: string,
    stationId: string | null,
    message: string,
    scoreDelta: number,
    servedOrderId: string | null
  ): OnlineCommandOutcome {
    const pos = command.clientPos;
    const drift =
      pos && isFiniteNumber(pos.x) && isFiniteNumber(pos.z)
        ? round3(Math.hypot(pos.x - seat.transform.x, pos.z - seat.transform.z))
        : null;
    return {
      action,
      stationId,
      message,
      scoreDelta,
      servedOrderId,
      serverPos: { x: round3(seat.transform.x), z: round3(seat.transform.z), yawRad: round3(seat.transform.yawRad) },
      clientPosDrift: drift
    };
  }

  /** Runs queued commands in arrival order; a command waiting for its movement fence holds its seat. */
  private processQueue(): void {
    if (this.queue.length === 0) return;
    this.queue.sort((a, b) => a.receivedIndex - b.receivedIndex);
    const blockedSeats = new Set<SeatRuntime>();
    const remaining: QueuedCommand[] = [];
    for (const entry of this.queue) {
      const { seat, command } = entry;
      if (blockedSeats.has(seat)) {
        remaining.push(entry);
        continue;
      }
      // Re-check the envelope at execution time (state may have moved on since submit).
      if (command.matchEpoch !== this.matchEpoch || entry.connectionEpoch !== seat.connectionEpoch) {
        this.settle(seat, command, 'rejected', 'STALE_EPOCH', null);
        continue;
      }
      if (seat.connection !== 'connected') {
        this.settle(seat, command, 'rejected', 'CONNECTION_LOST', null);
        continue;
      }
      const fence = command.moveSeqFence;
      if (
        fence !== undefined &&
        command.inputStreamEpoch === seat.inputStreamEpoch &&
        seat.lastMoveSeq < fence &&
        entry.waitedTicks < this.fenceWaitTicks
      ) {
        entry.waitedTicks += 1;
        blockedSeats.add(seat);
        remaining.push(entry);
        continue;
      }
      this.execute(seat, command);
    }
    this.queue.length = 0;
    this.queue.push(...remaining);
  }

  private execute(seat: SeatRuntime, command: OnlineKitchenCommand): void {
    const reject = (reason: OnlineRejectCode, message: string): void => {
      this.settle(seat, command, 'rejected', reason, this.outcome(seat, command, 'none', null, message, 0, null));
      this.draft('reject', seat.actorId, null, { reason, commandSeq: command.commandSeq, kind: command.kind });
    };

    switch (command.kind) {
      case 'ready': {
        if (this.roomPhase !== 'LOBBY') return reject('INVALID_PHASE', '준비는 대기실에서만 바꿀 수 있습니다.');
        seat.ready = command.ready !== false;
        this.settle(seat, command, 'applied', null, this.outcome(seat, command, 'ready', null, seat.ready ? '준비 완료' : '준비 해제', 0, null));
        this.draft('seat_ready', seat.actorId, null, { seat: seat.seat, ready: seat.ready });
        return;
      }
      case 'set_chef': {
        if (this.roomPhase !== 'LOBBY') return reject('INVALID_PHASE', '셰프는 대기실에서만 바꿀 수 있습니다.');
        // Concurrent HTTP requests can arrive out of order. Keep the latest pick for this seat.
        if (command.commandSeq <= seat.lastChefCommandSeq) {
          return reject('STALE_SEQUENCE', '이미 더 최근에 선택한 셰프가 있습니다.');
        }
        seat.lastChefCommandSeq = command.commandSeq;
        seat.chefId = parseChefAppearanceId(command.chefId) ?? 'default';
        this.settle(seat, command, 'applied', null, this.outcome(seat, command, 'set_chef', null, '셰프 변경', 0, null));
        return;
      }
      case 'start': {
        if (seat.seat !== 'P1') return reject('NOT_HOST', 'P1만 시작할 수 있습니다.');
        if (this.roomPhase === 'PLAYING') return reject('ALREADY_STARTED', '이미 시작했습니다.');
        if (this.roomPhase !== 'LOBBY') return reject('INVALID_PHASE', '대기실에서만 시작할 수 있습니다.');
        const allReady = ONLINE_SEATS.every((id) => {
          const s = this.seats[id];
          return s.sessionId !== null && s.connection === 'connected' && s.ready;
        });
        if (!allReady) return reject('NOT_ALL_READY', '두 명이 모두 접속해 준비해야 합니다.');
        // The engine flips READY → PLAYING once; a second call returns false.
        if (!this.engine.startCountdown('online_p1_start')) {
          return reject('ALREADY_STARTED', '타이머가 이미 시작되었습니다.');
        }
        this.roomPhase = 'PLAYING';
        this.settle(seat, command, 'applied', null, this.outcome(seat, command, 'start', null, '라운드 시작', 0, null));
        this.draft('round_start', null, null, { matchEpoch: this.matchEpoch });
        return;
      }
      case 'restart': {
        if (seat.seat !== 'P1') return reject('NOT_HOST', 'P1만 다시 시작할 수 있습니다.');
        if (this.roomPhase !== 'ENDED') return reject('INVALID_PHASE', '라운드가 끝난 뒤에만 다시 시작할 수 있습니다.');
        this.settle(seat, command, 'applied', null, this.outcome(seat, command, 'restart', null, '다시 하기', 0, null));
        this.restartMatch();
        return;
      }
      case 'throw':
        return reject('UNSUPPORTED_COMMAND', '스토리 1-6 엔진에는 던지기가 없습니다.');
      case 'switch_chef':
        return reject('SOLO_SWITCH_FORBIDDEN', '온라인 2인에서는 셰프를 교대할 수 없습니다.');
      case 'interact':
      case 'chop': {
        if (this.roomPhase !== 'PLAYING') return reject('INVALID_PHASE', '라운드 진행 중에만 조리할 수 있습니다.');
        const { x, z, yawRad } = seat.transform;
        const scoreBefore = this.engine.getSnapshot().score;
        if (command.kind === 'interact') {
          const result = this.engine.interactAtPositionAs(seat.actorId, x, z, yawRad);
          const scoreDelta = this.engine.getSnapshot().score - scoreBefore;
          const servedOrderId = result.servedReceipt?.orderId ?? null;
          const outcome = this.outcome(seat, command, result.action, result.stationId, result.message, scoreDelta, servedOrderId);
          if (!result.ok) {
            this.settle(seat, command, 'rejected', 'ACTION_FAILED', outcome);
            this.draft('reject', seat.actorId, result.stationId, { reason: 'ACTION_FAILED', action: result.action });
            return;
          }
          this.settle(seat, command, 'applied', null, outcome);
          this.draft(eventKindForAction(result.action), seat.actorId, result.stationId, {
            action: result.action,
            scoreDelta,
            orderId: servedOrderId
          });
          return;
        }
        const chop = this.engine.chopAtPositionAs(seat.actorId, x, z, yawRad);
        const workKind = chop.actionKind ?? 'chop';
        const outcome = this.outcome(
          seat,
          command,
          chop.chopped ? workKind : 'none',
          chop.stationId,
          chop.chopped ? (chop.completed ? `${workKind} 완료` : workKind) : '손질/세척할 대상이 없습니다.',
          0,
          null
        );
        if (!chop.chopped) {
          this.settle(seat, command, 'rejected', 'ACTION_FAILED', outcome);
          this.draft('reject', seat.actorId, chop.stationId, { reason: 'ACTION_FAILED', action: 'chop' });
          return;
        }
        this.settle(seat, command, 'applied', null, outcome);
        this.draft(workKind === 'wash' ? 'wash' : 'chop', seat.actorId, chop.stationId, {
          completed: chop.completed,
          result: chop.resultIngredient ?? null
        });
        return;
      }
    }
  }

  /** P1 restart after ENDED: new matchEpoch, engine back to READY, seats back to not-ready. */
  private restartMatch(): void {
    this.engine.restartRound();
    this.matchEpoch += 1;
    this.roomPhase = 'LOBBY';
    for (const id of ONLINE_SEATS) {
      const seat = this.seats[id];
      seat.ready = false;
      seat.lastChefCommandSeq = 0;
      this.neutraliseInput(seat);
      seat.dash.reset();
      if (seat.connection === 'expired') this.releaseSeat(seat);
    }
    this.lastStage = this.engine.getStage();
    this.placeChefsAtSpawn();
    this.draft('round_restart', null, null, { matchEpoch: this.matchEpoch });
  }

  private afterEngineTick(): void {
    const stage = this.engine.getStage();
    if (stage !== this.lastStage) {
      const from = this.lastStage;
      this.lastStage = stage;
      // Keep positions, but inside the new stage's floor and off its colliders.
      for (const id of ONLINE_SEATS) this.movementControllerFor(this.seats[id]).resolveCollisions(this.seats[id].transform);
      this.draft('stage_change', null, null, { from, to: stage });
    }
    if (this.roomPhase === 'PLAYING' && this.engine.getPhase() === 'ENDED') {
      this.roomPhase = 'ENDED';
      for (const id of ONLINE_SEATS) this.neutraliseInput(this.seats[id]);
      const summary = this.engine.getRoundSummary();
      this.draft('round_end', null, null, {
        score: summary.score,
        deliveredCount: summary.deliveredCount,
        expiredOrderCount: summary.expiredOrderCount,
        isTestScore: summary.isTestScore,
        roundEndSeq: summary.roundEndSeq
      });
    }
  }

  // -------------------------------------------------------------------------------------------
  // Internals: state & events
  // -------------------------------------------------------------------------------------------

  private publicSeats(): OnlineSeatPublicState[] {
    return ONLINE_SEATS.map((id) => {
      const seat = this.seats[id];
      return {
        seat: seat.seat,
        actorId: seat.actorId,
        chefId: seat.chefId,
        occupied: seat.sessionId !== null,
        connection: seat.connection,
        ready: seat.ready,
        graceRemainingSeconds:
          seat.connection === 'grace' && seat.graceStartedAt !== null
            ? round3(Math.max(0, this.reconnectGraceSeconds - (this.serverTimeSeconds - seat.graceStartedAt)))
            : null
      };
    });
  }

  private actorStates(): OnlineActorState[] {
    return ONLINE_SEATS.map((id) => {
      const seat = this.seats[id];
      return {
        actorId: seat.actorId,
        seat: seat.seat,
        x: round3(seat.transform.x),
        z: round3(seat.transform.z),
        yawRad: round3(seat.transform.yawRad),
        speedUnitsPerSec: round3(seat.transform.speedUnitsPerSec),
        isMoving: seat.transform.isMoving,
        dashing: seat.dashing,
        heldItem: this.engine.getHeldItemFor(seat.actorId),
        connection: seat.connection
      };
    });
  }

  /** Signatures without the per-second grace countdown, so an idle grace does not spam changes. */
  private seatsSignatureOf(seats: readonly OnlineSeatPublicState[]): string {
    return JSON.stringify(seats.map((s) => [s.seat, s.occupied, s.connection, s.ready, s.chefId]));
  }

  private commitSignatures(): void {
    const snapshot = this.engine.getSnapshot();
    this.engineSignatures.clear();
    for (const [key, value] of Object.entries(snapshot)) this.engineSignatures.set(key, JSON.stringify(value));
    this.engineSignatures.set('__roomPhase', this.roomPhase);
    this.engineSignatures.set('__matchEpoch', String(this.matchEpoch));
    this.seatsSignature = this.seatsSignatureOf(this.publicSeats());
    this.actorsSignature = JSON.stringify(this.actorStates());
  }

  private commitStateChange(): OnlineStateChange | null {
    const snapshot: Story16StateSnapshot = this.engine.getSnapshot();
    const changedEngine: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(snapshot)) {
      const sig = JSON.stringify(value);
      if (this.engineSignatures.get(key) !== sig) {
        // Engine snapshot keys only (room keys use the reserved "__" prefix below).
        changedEngine[key] = value;
        this.engineSignatures.set(key, sig);
      }
    }
    const seats = this.publicSeats();
    const seatsSig = this.seatsSignatureOf(seats);
    const seatsChanged = seatsSig !== this.seatsSignature;
    this.seatsSignature = seatsSig;
    const actors = this.actorStates();
    const actorsSig = JSON.stringify(actors);
    const actorsChanged = actorsSig !== this.actorsSignature;
    this.actorsSignature = actorsSig;
    const phaseOrEpochChanged =
      this.engineSignatures.get('__roomPhase') !== this.roomPhase ||
      this.engineSignatures.get('__matchEpoch') !== String(this.matchEpoch);
    this.engineSignatures.set('__roomPhase', this.roomPhase);
    this.engineSignatures.set('__matchEpoch', String(this.matchEpoch));

    if (Object.keys(changedEngine).length === 0 && !seatsChanged && !actorsChanged && !phaseOrEpochChanged) {
      return null;
    }
    const baseVersion = this.stateVersion;
    this.stateVersion += 1;
    return {
      type: 'state_change',
      version: this.stateVersion,
      baseVersion,
      matchEpoch: this.matchEpoch,
      roomPhase: this.roomPhase,
      seats: seatsChanged ? seats : null,
      actors,
      engine: changedEngine as unknown as Partial<Story16StateSnapshot>,
      serverTimeSeconds: round3(this.serverTimeSeconds)
    };
  }

  private draft(
    kind: OnlinePresentationEventKind,
    actorId: OnlineChefId | null,
    stationId: string | null,
    detail: Readonly<Record<string, string | number | boolean | null>>
  ): void {
    this.draftEvents.push({ kind, actorId, stationId, detail });
  }

  private finaliseEvent(draft: DraftEvent): OnlinePresentationEvent {
    this.eventVersion += 1;
    const event: OnlinePresentationEvent = {
      type: 'presentation_event',
      eventVersion: this.eventVersion,
      stateVersion: this.stateVersion,
      matchEpoch: this.matchEpoch,
      kind: draft.kind,
      actorId: draft.actorId,
      stationId: draft.stationId,
      detail: draft.detail
    };
    this.eventLog.push(event);
    if (this.eventLog.length > EVENT_LOG_LIMIT) this.eventLog.splice(0, this.eventLog.length - EVENT_LOG_LIMIT);
    return event;
  }

  private joinRejected(reason: OnlineRejectCode, message: string): OnlineJoinResult {
    return { ok: false, reason, message };
  }
}

// ---------------------------------------------------------------------------------------------
// Room directory: create by host, join by code
// ---------------------------------------------------------------------------------------------

export interface Story16OnlineRoomDirectoryOptions {
  readonly random?: () => number;
  readonly roomDefaults?: Omit<Story16OnlineRoomOptions, 'roomCode' | 'hostSessionId'>;
}

export class Story16OnlineRoomDirectory {
  private readonly rooms = new Map<OnlineRoomCode, Story16OnlineRoom>();

  constructor(private readonly options: Story16OnlineRoomDirectoryOptions = {}) {}

  /** New room with a fresh code; the creating session takes P1 (chef_1). */
  public createRoom(
    hostSessionId: OnlineSessionId,
    request: OnlineJoinRequest
  ): { readonly room: Story16OnlineRoom | null; readonly join: OnlineJoinResult } {
    let code = '';
    for (let attempt = 0; attempt < 64; attempt += 1) {
      const candidate = generateStory16RoomCode(this.options.random);
      if (!this.rooms.has(candidate)) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      return { room: null, join: { ok: false, reason: 'ROOM_CLOSED', message: '방 코드를 발급하지 못했습니다.' } };
    }
    const room = new Story16OnlineRoom({ ...(this.options.roomDefaults ?? {}), roomCode: code, hostSessionId });
    const join = room.join(hostSessionId, request);
    if (!join.ok) return { room: null, join };
    this.rooms.set(code, room);
    return { room, join };
  }

  /** Join by code; P2 (chef_2) for the second session, ROOM_FULL for a third. */
  public joinRoom(code: OnlineRoomCode, sessionId: OnlineSessionId, request: OnlineJoinRequest): OnlineJoinResult {
    const room = this.rooms.get(typeof code === 'string' ? code.trim().toUpperCase() : '');
    if (!room) return { ok: false, reason: 'ROOM_NOT_FOUND', message: '방 코드를 찾을 수 없습니다.' };
    return room.join(sessionId, request);
  }

  public getRoom(code: OnlineRoomCode): Story16OnlineRoom | null {
    return this.rooms.get(code) ?? null;
  }

  /** Closes and forgets a room (e.g. after both players left). */
  public removeRoom(code: OnlineRoomCode): boolean {
    const room = this.rooms.get(code);
    if (!room) return false;
    room.close();
    this.rooms.delete(code);
    return true;
  }

  /** Drops rooms that closed themselves. */
  public pruneClosed(): number {
    let removed = 0;
    for (const [code, room] of this.rooms) {
      if (room.getRoomPhase() === 'CLOSED') {
        this.rooms.delete(code);
        removed += 1;
      }
    }
    return removed;
  }
}
