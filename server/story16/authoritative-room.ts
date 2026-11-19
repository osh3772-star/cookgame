/**
 * Story 1-6 authoritative two-seat room (transport independent).
 *
 * One room = one existing `Story16StateEngine` (the Story 1-6 rules, map, orders and score; no
 * second rules engine). The transport authenticates a principal, routes parsed client messages,
 * forwards per-connection output and drives `advance(nowMs)`; everything else lives here:
 * seat/token checks, seat → chef binding (P1 → chef_1, P2 → chef_2), connection generations,
 * input fences, fixed-tick simulation, exactly-once kitchen commands with a result cache,
 * P1 start, reconnect snapshots and the provisional 15 s grace.
 *
 * Per tick: grace expiry → movement (latest intent per seat, existing `MovementController`
 * against the active layout's colliders and the other chef) → kitchen commands (round-robin one
 * per seat, alternating priority by tick, executed at the server pose through
 * `interactAtPositionAs` / `chopAtPositionAs`) → `engine.tick(dt)` → events → broadcast.
 * Order removal, score and plate return happen inside the single engine call of one command;
 * a command key executes at most once, duplicates get the cached result.
 */
import { MovementController, type ActorTransformXZ } from '../../src/visual/movement/MovementController';
import { Story16StateEngine } from '../../src/visual/story16/Story16StateEngine';
import type {
  IStory16RuleModule,
  Story16StageLayout,
  Story16StateSnapshot
} from '../../src/visual/story16/story-1-6-types';
import {
  STORY16_ONLINE_BROADCAST_EVERY_TICKS_DEV,
  STORY16_ONLINE_LEVEL_ID,
  STORY16_ONLINE_MAX_PENDING_COMMANDS,
  STORY16_ONLINE_MOVE_INTENT_TTL_MS_DEV,
  STORY16_ONLINE_PROTOCOL_VERSION,
  STORY16_ONLINE_RECONNECT_GRACE_MS_DEV,
  STORY16_ONLINE_REORDER_WINDOW_TICKS_DEV,
  STORY16_ONLINE_RESULT_CACHE_SIZE,
  STORY16_ONLINE_SEAT_IDS,
  STORY16_ONLINE_SEAT_TO_ACTOR,
  STORY16_ONLINE_TICK_HZ_DEV,
  STORY16_ROOM_CODE_ALPHABET,
  STORY16_ROOM_CODE_LENGTH,
  parseStory16ClientMessage,
  story16CommandKeyString,
  type Story16ChefPoseDto,
  type Story16ClientMessage,
  type Story16CommandKey,
  type Story16CommandResultDto,
  type Story16CommandStatus,
  type Story16HostControlMsg,
  type Story16HostControlStatus,
  type Story16InputFence,
  type Story16JoinRejectReason,
  type Story16KitchenCommandKind,
  type Story16KitchenCommandMsg,
  type Story16KitchenOutcomeDto,
  type Story16MoveFrameMsg,
  type Story16PresentationEventDto,
  type Story16PresentationEventKind,
  type Story16RoomPhase,
  type Story16RoomSnapshotDto,
  type Story16SeatDto,
  type Story16SeatId,
  type Story16SeatPresence,
  type Story16ServerMessage
} from '../../src/online/story16/protocol';

// ───────────────────────────── public adapter contract ─────────────────────────────

export interface Story16RoomOutputPort {
  send(connectionId: string, message: Story16ServerMessage): void;
  close?(connectionId: string, reason: 'replaced' | 'left'): void;
}

export interface Story16RoomOptions {
  readonly roomCode: string;
  readonly output: Story16RoomOutputPort;
  /** Monotonic server clock (ms) at creation; later calls pass the same clock. */
  readonly nowMs: number;
  readonly ruleModule?: IStory16RuleModule;
  readonly tickHz?: number;
  readonly broadcastEveryTicks?: number;
  readonly reconnectGraceMs?: number;
  readonly createSeatToken?: () => string;
}

/**
 * Story 1-6 local movement constants (Story16PlayableApp story movement: 3.8 / 3.3 u/s, 15 rad/s,
 * radius 0.3, other-chef body half 0.28). Mirrored here because the app keeps them private; keep equal.
 */
export const STORY16_ONLINE_MOVEMENT_DEV = {
  moveSpeedUnitsPerSec: 3.8,
  carrySpeedUnitsPerSec: 3.3,
  turnSpeedRadPerSec: 15.0,
  chefRadius: 0.3,
  otherChefBodyHalf: 0.28
} as const;

/** Maximum ticks simulated in one `advance` call; older backlog is dropped (clock stall safety). */
const MAX_CATCH_UP_TICKS = 10;
/** Spawn search around chef_1 (same offsets as the local inactive-chef placement). */
const SPAWN_OFFSETS: readonly (readonly [number, number])[] = [
  [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [1.2, 0.8], [-1.2, 0.8], [1.2, -0.8], [-1.2, -0.8], [1.8, 0], [-1.8, 0]
];

export function createStory16RoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < STORY16_ROOM_CODE_LENGTH; i += 1) {
    code += STORY16_ROOM_CODE_ALPHABET[Math.floor(random() * STORY16_ROOM_CODE_ALPHABET.length) % STORY16_ROOM_CODE_ALPHABET.length];
  }
  return code;
}

function defaultSeatToken(): string {
  const bytes = new Uint8Array(24);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (!c?.getRandomValues) {
    throw new Error('Story16 room: crypto.getRandomValues unavailable; pass createSeatToken');
  }
  c.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createStory16AuthoritativeRoom(options: Story16RoomOptions): Story16AuthoritativeRoom {
  return new Story16AuthoritativeRoom(options);
}

// ───────────────────────────── internal state ─────────────────────────────

interface PendingCommand {
  /** The exact key the client sent; every final result for this command is cached under it. */
  readonly key: Story16CommandKey;
  readonly seq: number;
  readonly command: Story16KitchenCommandKind;
  readonly receivedTick: number;
}

interface SeatState {
  readonly seatId: Story16SeatId;
  readonly actorId: 'chef_1' | 'chef_2';
  principalId: string | null;
  seatToken: string | null;
  connectionId: string | null;
  connectionEpoch: number;
  presence: Story16SeatPresence;
  ready: boolean;
  displayName: string | null;
  graceDeadlineMs: number | null;
  inputStreamEpoch: number;
  lastMoveSeq: number;
  moveIntent: { dirX: number; dirZ: number; receivedAtMs: number } | null;
  lastExecutedSeq: number;
  readonly pending: Map<number, PendingCommand>;
  /** Insertion-ordered result cache keyed by `story16CommandKeyString`. */
  readonly results: Map<string, Story16CommandResultDto>;
}

interface ConnectionState {
  readonly principalId: string;
  seatId: Story16SeatId | null;
}

type InteractResult = ReturnType<Story16StateEngine['interactAtPositionAs']>;

const INTERACT_EVENT: Readonly<Record<string, Story16PresentationEventKind | undefined>> = {
  pickup_ingredient: 'item_picked_up',
  pickup_plate: 'item_picked_up',
  pickup_dirty_plate: 'item_picked_up',
  place_on_board: 'item_placed',
  place_item_on_station: 'item_placed',
  place_dirty_in_sink: 'item_placed',
  place_in_pot: 'rice_started',
  scoop_cooked_rice: 'rice_scooped',
  add_to_plate: 'ingredient_added_to_plate',
  served_order: 'order_served',
  trashed: 'item_trashed'
};

// ───────────────────────────── room ─────────────────────────────

export class Story16AuthoritativeRoom {
  private readonly roomCode: string;
  private readonly output: Story16RoomOutputPort;
  private readonly engine: Story16StateEngine;
  private readonly tickHz: number;
  private readonly dtSec: number;
  private readonly dtMs: number;
  private readonly broadcastEveryTicks: number;
  private readonly graceMs: number;
  private readonly createSeatToken: () => string;

  private readonly seats: readonly SeatState[];
  private readonly connections = new Map<string, ConnectionState>();
  private readonly transforms = new Map<string, ActorTransformXZ>();

  private matchEpoch = 1;
  private serverTick = 0;
  private lastTickMs: number;
  private nowMs: number;
  private nextEventId = 1;
  private pendingEvents: Story16PresentationEventDto[] = [];
  private lastBroadcastEngineKey = '';
  private lastStage: Story16StateSnapshot['stage'];
  private knownOrderIds = new Set<string>();
  private lastExpiredCount = 0;
  private lastRoundEndSeq = 0;
  private disposed = false;
  /** True while `runTick` runs; events raised outside a tick confirm at the next tick. */
  private inTick = false;
  /** Full snapshot to every seat after the next tick (restart). */
  private snapshotAfterNextTick = false;

  constructor(options: Story16RoomOptions) {
    this.roomCode = options.roomCode;
    this.output = options.output;
    this.engine = new Story16StateEngine(options.ruleModule);
    this.engine.configureActors([STORY16_ONLINE_SEAT_TO_ACTOR.P1, STORY16_ONLINE_SEAT_TO_ACTOR.P2]);
    this.tickHz = positiveOr(options.tickHz, STORY16_ONLINE_TICK_HZ_DEV);
    this.dtSec = 1 / this.tickHz;
    this.dtMs = 1000 / this.tickHz;
    this.broadcastEveryTicks = Math.max(1, Math.floor(positiveOr(options.broadcastEveryTicks, STORY16_ONLINE_BROADCAST_EVERY_TICKS_DEV)));
    this.graceMs = positiveOr(options.reconnectGraceMs, STORY16_ONLINE_RECONNECT_GRACE_MS_DEV);
    this.createSeatToken = options.createSeatToken ?? defaultSeatToken;
    this.lastTickMs = options.nowMs;
    this.nowMs = options.nowMs;
    this.seats = STORY16_ONLINE_SEAT_IDS.map((seatId) => ({
      seatId,
      actorId: STORY16_ONLINE_SEAT_TO_ACTOR[seatId],
      principalId: null,
      seatToken: null,
      connectionId: null,
      connectionEpoch: 0,
      presence: 'empty' as Story16SeatPresence,
      ready: false,
      displayName: null,
      graceDeadlineMs: null,
      inputStreamEpoch: 0,
      lastMoveSeq: 0,
      moveIntent: null,
      lastExecutedSeq: 0,
      pending: new Map<number, PendingCommand>(),
      results: new Map<string, Story16CommandResultDto>()
    }));
    this.placeChefsAtSpawn();
    const snap = this.engine.getSnapshot();
    this.lastStage = snap.stage;
    this.knownOrderIds = new Set(snap.orderQueue.map((o) => o.orderId));
    this.lastExpiredCount = snap.expiredOrderCount;
    this.lastRoundEndSeq = this.engine.getRoundSummary().roundEndSeq;
  }

  // ─────────── transport-facing API ───────────

  public getRoomCode(): string {
    return this.roomCode;
  }

  /** Binds an authenticated transport connection (no seat yet; the client then joins or reconnects). */
  public connect(connectionId: string, principalId: string, nowMs: number): void {
    if (this.disposed) return;
    this.nowMs = nowMs;
    const existing = this.connections.get(connectionId);
    if (existing) {
      if (existing.principalId === principalId) return;
      this.disconnect(connectionId, nowMs);
    }
    this.connections.set(connectionId, { principalId, seatId: null });
  }

  /** Parses an untrusted decoded payload; malformed input gets `protocol_error`. */
  public receiveRaw(connectionId: string, raw: unknown, nowMs: number): void {
    const msg = parseStory16ClientMessage(raw);
    if (!msg) {
      this.send(connectionId, { type: 'protocol_error', code: 'malformed_message', detail: 'schema validation failed' });
      return;
    }
    this.receive(connectionId, msg, nowMs);
  }

  public receive(connectionId: string, message: Story16ClientMessage, nowMs: number): void {
    if (this.disposed) return;
    this.nowMs = nowMs;
    const conn = this.connections.get(connectionId);
    if (!conn) return;
    switch (message.type) {
      case 'join_room':
        this.handleJoin(connectionId, conn, message);
        return;
      case 'reconnect_seat':
        this.handleReconnect(connectionId, conn, message.protocolVersion, message.roomCode, message.seatToken);
        return;
      case 'leave_room':
        this.handleLeave(connectionId, conn);
        return;
      case 'request_snapshot':
        this.send(connectionId, { type: 'room_snapshot', snapshot: this.getSnapshot() });
        return;
      default:
        break;
    }
    const seat = this.seatOfConnection(connectionId, conn);
    if (!seat) {
      this.send(connectionId, { type: 'protocol_error', code: 'not_joined', detail: message.type });
      return;
    }
    switch (message.type) {
      case 'set_ready':
        if (message.connectionEpoch !== seat.connectionEpoch) {
          this.send(connectionId, { type: 'protocol_error', code: 'stale_connection', detail: 'set_ready' });
          return;
        }
        if (this.engine.getPhase() === 'READY') seat.ready = message.ready;
        return;
      case 'host_control':
        this.handleHostControl(connectionId, seat, message);
        return;
      case 'move_frame':
        this.handleMoveFrame(seat, message);
        return;
      case 'kitchen_command':
        this.handleKitchenCommand(connectionId, seat, message);
        return;
      case 'query_command_results':
        this.send(connectionId, {
          type: 'command_results_reply',
          results: message.keys.map((key) => this.lookupResult(seat, key))
        });
        return;
    }
  }

  /** Network drop: seat becomes provisional (grace), input neutralised, queued commands fenced off. */
  public disconnect(connectionId: string, nowMs: number): void {
    this.nowMs = nowMs;
    const conn = this.connections.get(connectionId);
    this.connections.delete(connectionId);
    if (!conn?.seatId) return;
    const seat = this.seat(conn.seatId);
    if (seat.connectionId !== connectionId) return;
    seat.connectionId = null;
    seat.presence = 'provisional';
    seat.ready = false;
    seat.graceDeadlineMs = nowMs + this.graceMs;
    this.neutraliseInput(seat, 'rejected_stale_connection');
  }

  /** Runs the fixed ticks due by `nowMs`; returns how many ran. */
  public advance(nowMs: number): number {
    if (this.disposed) return 0;
    this.nowMs = nowMs;
    let due = Math.floor((nowMs - this.lastTickMs) / this.dtMs);
    if (due <= 0) {
      this.expireGrace(nowMs);
      return 0;
    }
    if (due > MAX_CATCH_UP_TICKS) {
      this.lastTickMs = nowMs - MAX_CATCH_UP_TICKS * this.dtMs;
      due = MAX_CATCH_UP_TICKS;
    }
    for (let i = 0; i < due; i += 1) {
      this.lastTickMs += this.dtMs;
      this.runTick();
    }
    return due;
  }

  public getSnapshot(): Story16RoomSnapshotDto {
    return {
      protocolVersion: STORY16_ONLINE_PROTOCOL_VERSION,
      levelId: STORY16_ONLINE_LEVEL_ID,
      roomCode: this.roomCode,
      roomPhase: this.roomPhase(),
      matchEpoch: this.matchEpoch,
      serverTick: this.serverTick,
      serverTimeMs: this.nowMs,
      tickHz: this.tickHz,
      seats: this.seatDtos(),
      chefs: this.chefDtos(),
      engine: this.engine.getSnapshot()
    };
  }

  /** No connected or provisional seat (the registry may drop the room). */
  public isDisposable(): boolean {
    return this.seats.every((s) => s.presence === 'empty');
  }

  public dispose(): void {
    this.disposed = true;
    this.connections.clear();
    for (const seat of this.seats) {
      seat.pending.clear();
      seat.results.clear();
    }
  }

  // ─────────── lobby / seats ───────────

  private handleJoin(
    connectionId: string,
    conn: ConnectionState,
    msg: Extract<Story16ClientMessage, { type: 'join_room' }>
  ): void {
    const reject = (reason: Story16JoinRejectReason): void =>
      this.send(connectionId, { type: 'join_rejected', reason });
    if (msg.protocolVersion !== STORY16_ONLINE_PROTOCOL_VERSION) return reject('protocol_mismatch');
    if (msg.levelId !== STORY16_ONLINE_LEVEL_ID) return reject('level_mismatch');
    if (msg.ruleModuleId !== this.engine.getSnapshot().ruleModuleId) return reject('rule_mismatch');
    if (msg.roomCode !== this.roomCode) return reject('room_code_mismatch');
    if (conn.seatId || this.seats.some((s) => s.principalId === conn.principalId)) {
      return reject('already_seated');
    }
    if (this.engine.getPhase() !== 'READY') return reject('match_in_progress');
    const seat = this.seats.find((s) => s.presence === 'empty');
    if (!seat) return reject('room_full');
    seat.principalId = conn.principalId;
    seat.seatToken = this.createSeatToken();
    seat.displayName = msg.displayName ?? null;
    seat.ready = false;
    seat.results.clear();
    this.bindSeat(connectionId, conn, seat);
    this.send(connectionId, {
      type: 'join_accepted',
      seatId: seat.seatId,
      actorId: seat.actorId,
      seatToken: seat.seatToken,
      connectionEpoch: seat.connectionEpoch,
      reconnected: false,
      snapshot: this.getSnapshot()
    });
  }

  private handleReconnect(
    connectionId: string,
    conn: ConnectionState,
    protocolVersion: string,
    roomCode: string,
    seatToken: string
  ): void {
    const reject = (reason: Story16JoinRejectReason): void =>
      this.send(connectionId, { type: 'join_rejected', reason });
    if (protocolVersion !== STORY16_ONLINE_PROTOCOL_VERSION) return reject('protocol_mismatch');
    if (roomCode !== this.roomCode) return reject('room_code_mismatch');
    const seat = this.seats.find((s) => s.seatToken !== null && s.seatToken === seatToken);
    if (!seat || seat.principalId !== conn.principalId) return reject('seat_token_invalid');
    if (seat.presence === 'empty') return reject('seat_not_reconnectable');
    if (conn.seatId && conn.seatId !== seat.seatId) return reject('already_seated');
    const previous = seat.connectionId;
    if (previous && previous !== connectionId) {
      // Takeover by the same principal: the old connection is fenced and closed.
      const old = this.connections.get(previous);
      if (old) old.seatId = null;
      this.neutraliseInput(seat, 'rejected_stale_connection');
      this.send(previous, { type: 'protocol_error', code: 'stale_connection', detail: 'seat reconnected elsewhere' });
      this.output.close?.(previous, 'replaced');
      this.connections.delete(previous);
    }
    seat.graceDeadlineMs = null;
    this.bindSeat(connectionId, conn, seat);
    this.send(connectionId, {
      type: 'join_accepted',
      seatId: seat.seatId,
      actorId: seat.actorId,
      seatToken: seat.seatToken!,
      connectionEpoch: seat.connectionEpoch,
      reconnected: true,
      snapshot: this.getSnapshot()
    });
  }

  private bindSeat(connectionId: string, conn: ConnectionState, seat: SeatState): void {
    conn.seatId = seat.seatId;
    seat.connectionId = connectionId;
    seat.connectionEpoch += 1;
    seat.presence = 'connected';
    seat.moveIntent = null;
    seat.lastMoveSeq = 0;
  }

  private handleLeave(connectionId: string, conn: ConnectionState): void {
    const seat = this.seatOfConnection(connectionId, conn);
    conn.seatId = null;
    if (seat) this.releaseSeat(seat);
    this.output.close?.(connectionId, 'left');
    this.connections.delete(connectionId);
  }

  /** Frees a seat: held item returned once (while playing), identity and token cleared. */
  private releaseSeat(seat: SeatState): void {
    this.neutraliseInput(seat, 'rejected_not_seated');
    if (this.engine.getPhase() === 'PLAYING') this.returnHeldItemOnce(seat.actorId);
    seat.principalId = null;
    seat.seatToken = null;
    seat.connectionId = null;
    seat.presence = 'empty';
    seat.ready = false;
    seat.displayName = null;
    seat.graceDeadlineMs = null;
    seat.results.clear();
  }

  private expireGrace(nowMs: number): void {
    for (const seat of this.seats) {
      if (seat.presence === 'provisional' && seat.graceDeadlineMs !== null && nowMs >= seat.graceDeadlineMs) {
        this.releaseSeat(seat);
      }
    }
  }

  /**
   * Grace expiry / leave during play: puts the chef's held item on the first empty counter, once.
   * The engine has no drop API, so the existing interaction is run AT the counter's position
   * (distance 0 → that counter is the nearest station) and the result is verified. When no empty
   * counter exists the item stays in the idle chef's hand (still reachable via that chef only on
   * the next round reset) and no event is emitted.
   */
  private returnHeldItemOnce(actorId: string): void {
    if (!this.engine.getHeldItemFor(actorId)) return;
    const snap = this.engine.getSnapshot();
    const layout = this.engine.getActiveLayout();
    const freeCounter = layout.stations.find(
      (spec) =>
        spec.kind === 'counter' &&
        snap.stations.find((st) => st.stationId === spec.stationId)?.itemOnSurface === null &&
        // No other station close enough to win the nearest-station pick at distance 0.
        layout.stations.every(
          (other) =>
            other.stationId === spec.stationId ||
            Math.hypot(other.position[0] - spec.position[0], other.position[2] - spec.position[2]) > 0.25
        )
    );
    if (!freeCounter) return;
    const result = this.engine.interactAtPositionAs(
      actorId,
      freeCounter.position[0],
      freeCounter.position[2],
      0
    );
    if (result.ok && result.stationId === freeCounter.stationId) {
      this.emit('held_item_returned', actorId, freeCounter.stationId);
    }
  }

  /**
   * Fences queued commands with a final rejection under their ORIGINAL key and moves the sequence
   * cursor past them, so a later gap skip can never re-cache the same key with another status.
   */
  private neutraliseInput(seat: SeatState, pendingStatus: Story16CommandStatus): void {
    seat.moveIntent = null;
    for (const p of seat.pending.values()) {
      this.cacheResult(seat, {
        key: p.key,
        command: p.command,
        status: pendingStatus,
        duplicate: false,
        executedAtTick: null,
        outcome: null
      });
      if (p.seq > seat.lastExecutedSeq) seat.lastExecutedSeq = p.seq;
    }
    seat.pending.clear();
    const t = this.transforms.get(seat.actorId);
    if (t) {
      t.isMoving = false;
      t.speedUnitsPerSec = 0;
    }
  }

  // ─────────── host controls ───────────

  private handleHostControl(connectionId: string, seat: SeatState, msg: Story16HostControlMsg): void {
    const reply = (status: Story16HostControlStatus): void =>
      this.send(connectionId, {
        type: 'host_control_result',
        requestId: msg.requestId,
        status,
        matchEpoch: this.matchEpoch
      });
    if (seat.seatId !== 'P1') return reply('rejected_not_host');
    if (msg.connectionEpoch !== seat.connectionEpoch) return reply('rejected_stale_connection');
    if (msg.matchEpoch !== this.matchEpoch) return reply('rejected_stale_match');
    const phase = this.engine.getPhase();
    const body = msg.body;
    switch (body.control) {
      case 'start_round': {
        if (phase !== 'READY') return reply('rejected_wrong_phase');
        if (!this.seats.every((s) => s.presence === 'connected' && s.ready)) return reply('rejected_not_ready');
        if (!this.engine.startCountdown('online_p1_start')) return reply('rejected_wrong_phase');
        this.emit('round_started', seat.actorId, null);
        reply('applied');
        return;
      }
      case 'restart_round': {
        if (phase !== 'ENDED') return reply('rejected_wrong_phase');
        // Fence the old match's input under its own keys before the epoch moves on.
        for (const s of this.seats) this.neutraliseInput(s, 'rejected_stale_match');
        this.engine.restartRound();
        this.matchEpoch += 1;
        for (const s of this.seats) {
          s.ready = false;
          s.inputStreamEpoch = 0;
          s.lastExecutedSeq = 0;
          s.lastMoveSeq = 0;
        }
        this.placeChefsAtSpawn();
        this.resyncTrackers();
        this.emit('round_restarted', seat.actorId, null);
        reply('applied');
        this.snapshotAfterNextTick = true;
        return;
      }
      case 'set_plate_return_mode': {
        if (phase !== 'READY') return reply('rejected_wrong_phase');
        this.engine.setPlateReturnMode(body.mode);
        reply('applied');
        return;
      }
      case 'transition_stage': {
        if (phase !== 'PLAYING') return reply('rejected_wrong_phase');
        this.engine.transitionToStage(body.stage, { eventSource: 'online_host_dev' });
        this.afterEngineChange();
        reply('applied');
        return;
      }
    }
  }

  // ─────────── input ───────────

  private fenceStatus(seat: SeatState, fence: Story16InputFence): Story16CommandStatus | null {
    if (fence.matchEpoch !== this.matchEpoch) return 'rejected_stale_match';
    if (fence.connectionEpoch !== seat.connectionEpoch) return 'rejected_stale_connection';
    if (fence.actorId !== seat.actorId) return 'rejected_actor_mismatch';
    if (fence.inputStreamEpoch < seat.inputStreamEpoch) return 'rejected_stale_stream';
    if (fence.inputStreamEpoch > seat.inputStreamEpoch) {
      // New client input stream: older-stream queued commands are fenced, sequences restart.
      this.neutraliseInput(seat, 'rejected_stale_stream');
      seat.inputStreamEpoch = fence.inputStreamEpoch;
      seat.lastExecutedSeq = 0;
      seat.lastMoveSeq = 0;
    }
    return null;
  }

  private handleMoveFrame(seat: SeatState, msg: Story16MoveFrameMsg): void {
    if (this.fenceStatus(seat, msg) !== null) return;
    if (msg.moveSeq <= seat.lastMoveSeq) return;
    seat.lastMoveSeq = msg.moveSeq;
    const mag = Math.hypot(msg.dirX, msg.dirZ);
    const scale = mag > 1 ? 1 / mag : 1;
    seat.moveIntent = { dirX: msg.dirX * scale, dirZ: msg.dirZ * scale, receivedAtMs: this.nowMs };
  }

  private handleKitchenCommand(connectionId: string, seat: SeatState, msg: Story16KitchenCommandMsg): void {
    const key: Story16CommandKey = {
      matchEpoch: msg.matchEpoch,
      inputStreamEpoch: msg.inputStreamEpoch,
      commandSeq: msg.commandSeq
    };
    const reply = (status: Story16CommandStatus): void =>
      this.send(connectionId, {
        type: 'command_result',
        result: { key, command: msg.command, status, duplicate: false, executedAtTick: null, outcome: null }
      });
    if (msg.actorId !== seat.actorId) return reply('rejected_actor_mismatch');
    // A key that already has a final result answers with that SAME result, before any fence: a
    // resend carrying an older connection/stream epoch (e.g. retransmitted after a reconnect) must
    // learn the original outcome (served receipt included), never a rejection that hides a score
    // that was already applied, and never a second execution.
    const cached = seat.results.get(story16CommandKeyString(seat.seatId, key));
    if (cached) {
      this.send(connectionId, { type: 'command_result', result: { ...cached, duplicate: true } });
      return;
    }
    const fence = this.fenceStatus(seat, msg);
    if (fence) return reply(fence);
    if (seat.pending.has(msg.commandSeq)) return reply('pending');
    if (msg.commandSeq <= seat.lastExecutedSeq) return reply('rejected_bad_sequence');
    if (this.engine.getPhase() !== 'PLAYING') return reply('rejected_not_playing');
    if (seat.pending.size >= STORY16_ONLINE_MAX_PENDING_COMMANDS) return reply('rejected_rate_limited');
    seat.pending.set(msg.commandSeq, { key, seq: msg.commandSeq, command: msg.command, receivedTick: this.serverTick });
  }

  private lookupResult(seat: SeatState, key: Story16CommandKey): Story16CommandResultDto {
    const cached = seat.results.get(story16CommandKeyString(seat.seatId, key));
    if (cached) return { ...cached, duplicate: true };
    const isPending =
      key.matchEpoch === this.matchEpoch &&
      key.inputStreamEpoch === seat.inputStreamEpoch &&
      seat.pending.has(key.commandSeq);
    return {
      key,
      command: null,
      status: isPending ? 'pending' : 'not_found',
      duplicate: false,
      executedAtTick: null,
      outcome: null
    };
  }

  /**
   * Every cached result is final: the first one recorded for a key wins and is never replaced, so
   * the issuing connection, a duplicate send and a post-reconnect query all see the same value.
   */
  private cacheResult(seat: SeatState, result: Story16CommandResultDto): void {
    const k = story16CommandKeyString(seat.seatId, result.key);
    if (seat.results.has(k)) return;
    seat.results.set(k, result);
    while (seat.results.size > STORY16_ONLINE_RESULT_CACHE_SIZE) {
      const oldest = seat.results.keys().next().value;
      if (oldest === undefined) break;
      seat.results.delete(oldest);
    }
  }

  // ─────────── fixed tick ───────────

  private runTick(): void {
    this.serverTick += 1;
    this.inTick = true;
    try {
      this.runTickBody();
    } finally {
      this.inTick = false;
    }
  }

  private runTickBody(): void {
    this.expireGrace(this.nowMs);
    const phase = this.engine.getPhase();
    const order = this.serverTick % 2 === 0 ? [this.seats[0], this.seats[1]] : [this.seats[1], this.seats[0]];

    if (phase !== 'ENDED') {
      for (const seat of order) this.stepMovement(seat);
    }
    if (phase === 'PLAYING') {
      this.skipStaleGaps();
      let progressed = true;
      while (progressed) {
        progressed = false;
        for (const seat of order) {
          const next = seat.pending.get(seat.lastExecutedSeq + 1);
          if (!next) continue;
          seat.pending.delete(next.seq);
          seat.lastExecutedSeq = next.seq;
          this.executeCommand(seat, next);
          progressed = true;
          if (this.engine.getPhase() !== 'PLAYING') break;
        }
        if (this.engine.getPhase() !== 'PLAYING') break;
      }
    }

    this.engine.tick(this.dtSec);
    this.afterEngineChange();

    if (this.snapshotAfterNextTick) {
      this.snapshotAfterNextTick = false;
      this.lastBroadcastEngineKey = engineKey(this.engine.getSnapshot());
      for (const s of this.seats) {
        if (s.connectionId) this.send(s.connectionId, { type: 'room_snapshot', snapshot: this.getSnapshot() });
      }
    }
    if (this.serverTick % this.broadcastEveryTicks === 0 || this.pendingEvents.length > 0) {
      this.broadcast();
    }
  }

  /** A missing lower `commandSeq` waits the reorder window, then is skipped (late copy → superseded). */
  private skipStaleGaps(): void {
    for (const seat of this.seats) {
      if (seat.pending.size === 0 || seat.pending.has(seat.lastExecutedSeq + 1)) continue;
      let lowest = Infinity;
      let lowestTick = 0;
      for (const p of seat.pending.values()) {
        if (p.seq < lowest) {
          lowest = p.seq;
          lowestTick = p.receivedTick;
        }
      }
      if (this.serverTick - lowestTick < STORY16_ONLINE_REORDER_WINDOW_TICKS_DEV) continue;
      for (let seq = seat.lastExecutedSeq + 1; seq < lowest; seq += 1) {
        this.cacheResult(seat, {
          key: { matchEpoch: this.matchEpoch, inputStreamEpoch: seat.inputStreamEpoch, commandSeq: seq },
          command: null,
          status: 'rejected_superseded',
          duplicate: false,
          executedAtTick: null,
          outcome: null
        });
      }
      seat.lastExecutedSeq = lowest - 1;
    }
  }

  private stepMovement(seat: SeatState): void {
    const t = this.transforms.get(seat.actorId);
    if (!t) return;
    const intent = seat.moveIntent;
    const live =
      seat.presence === 'connected' &&
      intent !== null &&
      this.nowMs - intent.receivedAtMs <= STORY16_ONLINE_MOVE_INTENT_TTL_MS_DEV;
    if (!live) {
      t.isMoving = false;
      t.speedUnitsPerSec = 0;
      return;
    }
    const controller = this.movementFor(seat.actorId);
    // Camera yaw 0 maps screen (x, y) to world (x, -z): world-space intent passes straight through.
    controller.step(t, intent.dirX, -intent.dirZ, 0, this.engine.getHeldItemFor(seat.actorId) !== null, this.dtSec);
  }

  private movementFor(actorId: string): MovementController {
    const layout = this.engine.getActiveLayout();
    const h = STORY16_ONLINE_MOVEMENT_DEV.otherChefBodyHalf;
    const others = [...this.transforms.entries()]
      .filter(([id]) => id !== actorId)
      .map(([id, o]) => ({ id: `chef_body_${id}`, minX: o.x - h, maxX: o.x + h, minZ: o.z - h, maxZ: o.z + h }));
    return new MovementController({
      moveSpeedUnitsPerSec: STORY16_ONLINE_MOVEMENT_DEV.moveSpeedUnitsPerSec,
      carrySpeedUnitsPerSec: STORY16_ONLINE_MOVEMENT_DEV.carrySpeedUnitsPerSec,
      turnSpeedRadPerSec: STORY16_ONLINE_MOVEMENT_DEV.turnSpeedRadPerSec,
      chefRadius: STORY16_ONLINE_MOVEMENT_DEV.chefRadius,
      boundsMinXZ: layout.boundsMinXZ,
      boundsMaxXZ: layout.boundsMaxXZ,
      obstacles: [...layout.colliders, ...others]
    });
  }

  /** Executes one kitchen command at the SERVER pose through the existing engine; caches the result. */
  private executeCommand(seat: SeatState, cmd: PendingCommand): void {
    const t = this.transforms.get(seat.actorId)!;
    let outcome: Story16KitchenOutcomeDto;
    if (cmd.command === 'interact') {
      const r: InteractResult = this.engine.interactAtPositionAs(seat.actorId, t.x, t.z, t.yawRad);
      outcome = {
        ok: r.ok,
        action: r.action,
        stationId: r.stationId,
        message: r.message,
        ...(r.servedReceipt ? { servedReceipt: r.servedReceipt } : {})
      };
      const kind = r.ok ? INTERACT_EVENT[r.action] : undefined;
      if (kind) {
        this.emit(kind, seat.actorId, r.stationId, r.servedReceipt ? { receipt: r.servedReceipt } : {});
      }
    } else {
      const r = this.engine.chopAtPositionAs(seat.actorId, t.x, t.z, t.yawRad);
      outcome = {
        ok: r.chopped,
        action: r.chopped ? (r.actionKind ?? 'chop') : 'none',
        stationId: r.stationId,
        message: this.engine.getSnapshot().lastActionMessage,
        completed: r.completed
      };
      if (r.chopped) {
        const wash = r.actionKind === 'wash';
        const kind: Story16PresentationEventKind = r.completed
          ? wash ? 'wash_completed' : 'chop_completed'
          : wash ? 'wash_progress' : 'chop_progress';
        const done = this.stationProgress(r.stationId);
        this.emit(kind, seat.actorId, r.stationId, done === null ? {} : { progress: { done } });
      }
    }
    const result: Story16CommandResultDto = {
      key: cmd.key,
      command: cmd.command,
      status: 'executed',
      duplicate: false,
      executedAtTick: this.serverTick,
      outcome
    };
    this.cacheResult(seat, result);
    if (seat.connectionId) this.send(seat.connectionId, { type: 'command_result', result });
  }

  private stationProgress(stationId: string | null): number | null {
    if (!stationId) return null;
    const st = this.engine.getSnapshot().stations.find((s) => s.stationId === stationId)?.itemOnSurface;
    if (st?.kind === 'raw') return st.chopCount;
    if (st?.kind === 'dirty_plate') return st.washCount;
    return null;
  }

  /** Engine-driven changes: round end, stage change (layout → push chefs clear), orders, expiry. */
  private afterEngineChange(): void {
    const snap = this.engine.getSnapshot();
    if (snap.stage !== this.lastStage) {
      this.lastStage = snap.stage;
      for (const actorId of this.transforms.keys()) {
        this.movementFor(actorId).resolveCollisions(this.transforms.get(actorId)!);
      }
      this.emit('stage_changed', null, null, { stage: snap.stage });
    }
    const newOrders = snap.orderQueue.map((o) => o.orderId).filter((id) => !this.knownOrderIds.has(id));
    this.knownOrderIds = new Set(snap.orderQueue.map((o) => o.orderId));
    if (newOrders.length > 0) this.emit('order_spawned', null, null, { orderIds: newOrders });
    if (snap.expiredOrderCount > this.lastExpiredCount) {
      this.emit('orders_expired', null, null);
    }
    this.lastExpiredCount = snap.expiredOrderCount;
    const endSeq = this.engine.getRoundSummary().roundEndSeq;
    if (endSeq !== this.lastRoundEndSeq) {
      this.lastRoundEndSeq = endSeq;
      for (const seat of this.seats) this.neutraliseInput(seat, 'rejected_not_playing');
      this.emit('round_ended', null, null);
    }
  }

  private resyncTrackers(): void {
    const snap = this.engine.getSnapshot();
    this.lastStage = snap.stage;
    this.knownOrderIds = new Set(snap.orderQueue.map((o) => o.orderId));
    this.lastExpiredCount = snap.expiredOrderCount;
    this.lastRoundEndSeq = this.engine.getRoundSummary().roundEndSeq;
    this.lastBroadcastEngineKey = '';
  }

  // ─────────── output ───────────

  private emit(
    kind: Story16PresentationEventKind,
    actorId: string | null,
    stationId: string | null,
    extra: Partial<Pick<Story16PresentationEventDto, 'receipt' | 'orderIds' | 'stage' | 'progress'>> = {}
  ): void {
    this.pendingEvents.push({
      eventId: this.nextEventId++,
      confirmedAtTick: this.inTick ? this.serverTick : this.serverTick + 1,
      kind,
      actorId,
      stationId,
      ...extra
    });
  }

  private broadcast(): void {
    const engine = this.engine.getSnapshot();
    const key = engineKey(engine);
    const engineChanged = key !== this.lastBroadcastEngineKey;
    this.lastBroadcastEngineKey = key;
    const events = this.pendingEvents;
    this.pendingEvents = [];
    const msg: Story16ServerMessage = {
      type: 'tick_update',
      matchEpoch: this.matchEpoch,
      serverTick: this.serverTick,
      serverTimeMs: this.nowMs,
      roomPhase: this.roomPhase(),
      seats: this.seatDtos(),
      chefs: this.chefDtos(),
      timer: { phase: engine.phase, remainingSeconds: engine.remainingSeconds, formattedTime: engine.formattedTime },
      ...(engineChanged ? { engine } : {}),
      events
    };
    for (const seat of this.seats) {
      if (seat.connectionId) this.send(seat.connectionId, msg);
    }
  }

  private send(connectionId: string, message: Story16ServerMessage): void {
    this.output.send(connectionId, message);
  }

  private roomPhase(): Story16RoomPhase {
    const p = this.engine.getPhase();
    return p === 'READY' ? 'LOBBY' : p;
  }

  private seatDtos(): Story16SeatDto[] {
    return this.seats.map((s) => ({
      seatId: s.seatId,
      actorId: s.actorId,
      presence: s.presence,
      ready: s.ready,
      displayName: s.displayName,
      graceDeadlineMs: s.graceDeadlineMs
    }));
  }

  private chefDtos(): Story16ChefPoseDto[] {
    return this.seats.map((s) => {
      const t = this.transforms.get(s.actorId)!;
      return {
        actorId: s.actorId,
        x: round4(t.x),
        z: round4(t.z),
        yawRad: round4(t.yawRad),
        moving: t.isMoving,
        held: this.engine.getHeldItemFor(s.actorId)
      };
    });
  }

  // ─────────── helpers ───────────

  private seat(seatId: Story16SeatId): SeatState {
    return this.seats.find((s) => s.seatId === seatId)!;
  }

  /** Seat is resolved ONLY from the authenticated connection binding (never from message fields). */
  private seatOfConnection(connectionId: string, conn: ConnectionState): SeatState | null {
    if (!conn.seatId) return null;
    const seat = this.seat(conn.seatId);
    return seat.connectionId === connectionId && seat.principalId === conn.principalId ? seat : null;
  }

  /** chef_1 at the layout spawn; chef_2 at the first free offset (local placement offsets). */
  private placeChefsAtSpawn(): void {
    const layout = this.engine.getActiveLayout();
    const [sx, sz] = layout.initialSpawnXZ;
    const first: ActorTransformXZ = { x: sx, z: sz, yawRad: 0, speedUnitsPerSec: 0, isMoving: false };
    const spot = SPAWN_OFFSETS.find(([dx, dz]) => isFreeSpot(layout, sx + dx, sz + dz, first));
    const second: ActorTransformXZ = {
      x: sx + (spot?.[0] ?? 0.9),
      z: sz + (spot?.[1] ?? 0),
      yawRad: 0,
      speedUnitsPerSec: 0,
      isMoving: false
    };
    this.transforms.set(STORY16_ONLINE_SEAT_TO_ACTOR.P1, first);
    this.transforms.set(STORY16_ONLINE_SEAT_TO_ACTOR.P2, second);
  }
}

function isFreeSpot(layout: Story16StageLayout, x: number, z: number, other: ActorTransformXZ): boolean {
  const r = 0.32;
  return (
    x >= layout.boundsMinXZ[0] + r &&
    x <= layout.boundsMaxXZ[0] - r &&
    z >= layout.boundsMinXZ[1] + r &&
    z <= layout.boundsMaxXZ[1] - r &&
    Math.hypot(x - other.x, z - other.z) >= 0.75 &&
    !layout.colliders.some((c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)
  );
}

/** Engine snapshot identity without the per-tick clock fields. */
function engineKey(s: Story16StateSnapshot): string {
  return JSON.stringify({ ...s, remainingSeconds: 0, formattedTime: '', countsDownBeforeFirstDelivery: false });
}

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function round4(n: number): number {
  return Number(n.toFixed(4));
}
