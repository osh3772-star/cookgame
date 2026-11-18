/**
 * Story 1-6 online two-seat protocol (transport independent).
 *
 * The authoritative room (`server/story16/authoritative-room.ts`) is the only owner of time, score,
 * items, orders and chef poses. Clients never send coordinates, scores or item states: they send
 * movement intent frames (latest-wins) and discrete kitchen commands (exactly-once by key).
 *
 * Fences on every gameplay message: `matchEpoch` (round instance), `connectionEpoch` (seat's
 * current connection generation), `inputStreamEpoch` (client input stream generation; a new stream
 * restarts sequence numbers), `actorId` (must equal the seat's bound chef) and a per-stream
 * sequence (`moveSeq` for movement, `commandSeq` for kitchen commands).
 *
 * Rules, recipes, scoring and the map are the existing Story 1-6 core (`Story16StateEngine`,
 * `story-1-6-config`, `story-1-6-types`); this file only describes the wire contract.
 */
import type {
  Story16DeliveryReceipt,
  Story16HeldItem,
  Story16PlayPhase,
  Story16StageId,
  Story16StateSnapshot
} from '../../visual/story16/story-1-6-types';

// ───────────────────────────── constants ─────────────────────────────

export const STORY16_ONLINE_PROTOCOL_VERSION = 'story16-online/1' as const;
export type Story16OnlineProtocolVersion = typeof STORY16_ONLINE_PROTOCOL_VERSION;

/** The only level this protocol serves (first online round). */
export const STORY16_ONLINE_LEVEL_ID = 'story-1-6' as const;

/** Seat → chef binding is fixed: P1 → chef_1, P2 → chef_2. Solo chef switching is not available online. */
export const STORY16_ONLINE_SEAT_IDS = ['P1', 'P2'] as const;
export type Story16SeatId = (typeof STORY16_ONLINE_SEAT_IDS)[number];
export const STORY16_ONLINE_SEAT_TO_ACTOR: Readonly<Record<Story16SeatId, 'chef_1' | 'chef_2'>> = {
  P1: 'chef_1',
  P2: 'chef_2'
};

/** Fixed simulation tick (pilot value; 30 Hz is the attached spec's test candidate). DEV. */
export const STORY16_ONLINE_TICK_HZ_DEV = 20;
/** State broadcast every N ticks (20 Hz / 2 = 10 Hz pilot value). DEV. */
export const STORY16_ONLINE_BROADCAST_EVERY_TICKS_DEV = 2;
/** Provisional seat hold after a disconnect (design candidate 15 s). DEV. */
export const STORY16_ONLINE_RECONNECT_GRACE_MS_DEV = 15_000;
/** A movement intent with no newer frame is neutralised after this long (loss safety). DEV. */
export const STORY16_ONLINE_MOVE_INTENT_TTL_MS_DEV = 250;
/** Kitchen commands wait this many ticks for a missing lower `commandSeq` before the gap is skipped. DEV. */
export const STORY16_ONLINE_REORDER_WINDOW_TICKS_DEV = 3;
/** Per-seat bound on buffered (not yet executed) kitchen commands. */
export const STORY16_ONLINE_MAX_PENDING_COMMANDS = 32;
/** Per-seat bound on cached command results kept for duplicate replies and result queries. */
export const STORY16_ONLINE_RESULT_CACHE_SIZE = 512;
/** Room codes: 6 characters from an unambiguous alphabet. */
export const STORY16_ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' as const;
export const STORY16_ROOM_CODE_LENGTH = 6;
export const STORY16_ROOM_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

// ───────────────────────────── shared DTOs ─────────────────────────────

/** Exactly-once identity of a kitchen command within a seat. */
export interface Story16CommandKey {
  readonly matchEpoch: number;
  readonly inputStreamEpoch: number;
  readonly commandSeq: number;
}

/** Fence header carried by movement frames and kitchen commands. */
export interface Story16InputFence {
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  /** Must equal the seat's bound chef; the room never trusts it to pick the seat. */
  readonly actorId: string;
}

export type Story16SeatPresence = 'empty' | 'connected' | 'provisional';

export interface Story16SeatDto {
  readonly seatId: Story16SeatId;
  readonly actorId: 'chef_1' | 'chef_2';
  readonly presence: Story16SeatPresence;
  readonly ready: boolean;
  readonly displayName: string | null;
  /** Server clock (ms) when a provisional seat is released; null otherwise. */
  readonly graceDeadlineMs: number | null;
}

export interface Story16ChefPoseDto {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yawRad: number;
  readonly moving: boolean;
  readonly held: Story16HeldItem | null;
}

/** Room lifecycle around the engine's own READY/PLAYING/ENDED phase. */
export type Story16RoomPhase = 'LOBBY' | 'PLAYING' | 'ENDED';

export interface Story16TimerDto {
  readonly phase: Story16PlayPhase;
  readonly remainingSeconds: number;
  readonly formattedTime: string;
}

/** Full authoritative snapshot: first join, reconnect, explicit resync. */
export interface Story16RoomSnapshotDto {
  readonly protocolVersion: Story16OnlineProtocolVersion;
  readonly levelId: typeof STORY16_ONLINE_LEVEL_ID;
  readonly roomCode: string;
  readonly roomPhase: Story16RoomPhase;
  readonly matchEpoch: number;
  /** Version of the confirmed state; presentation effects play only once this tick is applied. */
  readonly serverTick: number;
  readonly serverTimeMs: number;
  readonly tickHz: number;
  readonly seats: readonly Story16SeatDto[];
  readonly chefs: readonly Story16ChefPoseDto[];
  /** The existing engine snapshot, unchanged (rules, orders, score, stations, hands). */
  readonly engine: Story16StateSnapshot;
}

export type Story16PresentationEventKind =
  | 'round_started'
  | 'round_ended'
  | 'round_restarted'
  | 'stage_changed'
  | 'item_picked_up'
  | 'item_placed'
  | 'ingredient_added_to_plate'
  | 'rice_started'
  | 'rice_scooped'
  | 'chop_progress'
  | 'chop_completed'
  | 'wash_progress'
  | 'wash_completed'
  | 'order_served'
  | 'order_spawned'
  | 'orders_expired'
  | 'item_trashed'
  | 'held_item_returned';

/** Presentation-only event (sound/FX/animation). Never creates items or changes score on the client. */
export interface Story16PresentationEventDto {
  /** Room-wide monotonic id; clients drop ids they have already played. */
  readonly eventId: number;
  /** Play only after applying state with `serverTick >= confirmedAtTick`. */
  readonly confirmedAtTick: number;
  readonly kind: Story16PresentationEventKind;
  readonly actorId: string | null;
  readonly stationId: string | null;
  readonly receipt?: Story16DeliveryReceipt;
  readonly orderIds?: readonly string[];
  readonly stage?: Story16StageId;
  /** Board chop / sink wash hits so far (the engine keeps the required counts private). */
  readonly progress?: { readonly done: number };
}

// ───────────────────────────── client → server ─────────────────────────────

export interface Story16JoinRoomMsg {
  readonly type: 'join_room';
  readonly protocolVersion: string;
  readonly levelId: string;
  readonly ruleModuleId: string;
  readonly roomCode: string;
  readonly displayName?: string;
}

export interface Story16ReconnectSeatMsg {
  readonly type: 'reconnect_seat';
  readonly protocolVersion: string;
  readonly roomCode: string;
  readonly seatToken: string;
}

export interface Story16LeaveRoomMsg {
  readonly type: 'leave_room';
}

export interface Story16SetReadyMsg {
  readonly type: 'set_ready';
  readonly connectionEpoch: number;
  readonly ready: boolean;
}

export type Story16HostControl =
  | { readonly control: 'start_round' }
  | { readonly control: 'restart_round' }
  | { readonly control: 'set_plate_return_mode'; readonly mode: 'clean' | 'dirty' }
  /** DEV: the local app also triggers stage changes externally; no auto schedule in the TEST rules. */
  | { readonly control: 'transition_stage'; readonly stage: Story16StageId };

/** P1-only room controls. `requestId` correlates the reply; controls are naturally once-only. */
export interface Story16HostControlMsg {
  readonly type: 'host_control';
  readonly requestId: string;
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly body: Story16HostControl;
}

/**
 * Movement intent in WORLD XZ (the client converts its camera-relative stick/keys). Latest
 * `moveSeq` wins; |dir| ≤ 1 (clamped). Held until a newer frame or the intent TTL expires.
 */
export interface Story16MoveFrameMsg extends Story16InputFence {
  readonly type: 'move_frame';
  readonly moveSeq: number;
  readonly dirX: number;
  readonly dirZ: number;
}

/** `interact` = Space (pick up / place / serve / trash); `work` = C (chop or wash at the nearest station). */
export type Story16KitchenCommandKind = 'interact' | 'work';

export interface Story16KitchenCommandMsg extends Story16InputFence {
  readonly type: 'kitchen_command';
  readonly commandSeq: number;
  readonly command: Story16KitchenCommandKind;
}

/** After reconnect: ask which earlier commands executed (never blindly replay old inputs). */
export interface Story16QueryCommandResultsMsg {
  readonly type: 'query_command_results';
  readonly keys: readonly Story16CommandKey[];
}

export interface Story16RequestSnapshotMsg {
  readonly type: 'request_snapshot';
}

export type Story16ClientMessage =
  | Story16JoinRoomMsg
  | Story16ReconnectSeatMsg
  | Story16LeaveRoomMsg
  | Story16SetReadyMsg
  | Story16HostControlMsg
  | Story16MoveFrameMsg
  | Story16KitchenCommandMsg
  | Story16QueryCommandResultsMsg
  | Story16RequestSnapshotMsg;

// ───────────────────────────── server → client ─────────────────────────────

export type Story16JoinRejectReason =
  | 'protocol_mismatch'
  | 'level_mismatch'
  | 'rule_mismatch'
  | 'room_code_mismatch'
  | 'room_full'
  | 'match_in_progress'
  | 'already_seated'
  | 'seat_token_invalid'
  | 'seat_not_reconnectable';

export interface Story16JoinAcceptedMsg {
  readonly type: 'join_accepted';
  readonly seatId: Story16SeatId;
  readonly actorId: 'chef_1' | 'chef_2';
  /** Secret for `reconnect_seat`; bound to the authenticated principal as well. */
  readonly seatToken: string;
  readonly connectionEpoch: number;
  readonly reconnected: boolean;
  readonly snapshot: Story16RoomSnapshotDto;
}

export interface Story16JoinRejectedMsg {
  readonly type: 'join_rejected';
  readonly reason: Story16JoinRejectReason;
}

export interface Story16RoomSnapshotMsg {
  readonly type: 'room_snapshot';
  readonly snapshot: Story16RoomSnapshotDto;
}

/** Normal-path update: poses and timer every broadcast; the engine snapshot only when it changed. */
export interface Story16TickUpdateMsg {
  readonly type: 'tick_update';
  readonly matchEpoch: number;
  readonly serverTick: number;
  readonly serverTimeMs: number;
  readonly roomPhase: Story16RoomPhase;
  readonly seats: readonly Story16SeatDto[];
  readonly chefs: readonly Story16ChefPoseDto[];
  readonly timer: Story16TimerDto;
  /** Present when any non-timer engine field changed since the previous broadcast. */
  readonly engine?: Story16StateSnapshot;
  readonly events: readonly Story16PresentationEventDto[];
}

export type Story16CommandStatus =
  | 'executed'
  | 'pending'
  | 'rejected_stale_match'
  | 'rejected_stale_connection'
  | 'rejected_stale_stream'
  | 'rejected_actor_mismatch'
  | 'rejected_not_seated'
  | 'rejected_not_playing'
  | 'rejected_bad_sequence'
  | 'rejected_superseded'
  | 'rejected_rate_limited'
  | 'not_found';

/** Engine outcome of an executed kitchen command (copied from the engine's own result). */
export interface Story16KitchenOutcomeDto {
  readonly ok: boolean;
  /** Engine `interactAtPosition` action, or `chop` / `wash` / `none` for `work`. */
  readonly action: string;
  readonly stationId: string | null;
  readonly message: string;
  readonly completed?: boolean;
  readonly servedReceipt?: Story16DeliveryReceipt;
}

export interface Story16CommandResultDto {
  readonly key: Story16CommandKey;
  readonly command: Story16KitchenCommandKind | null;
  readonly status: Story16CommandStatus;
  /** True when this reply came from the result cache (duplicate send). */
  readonly duplicate: boolean;
  readonly executedAtTick: number | null;
  readonly outcome: Story16KitchenOutcomeDto | null;
}

export interface Story16CommandResultMsg {
  readonly type: 'command_result';
  readonly result: Story16CommandResultDto;
}

export interface Story16CommandResultsReplyMsg {
  readonly type: 'command_results_reply';
  readonly results: readonly Story16CommandResultDto[];
}

export type Story16HostControlStatus =
  | 'applied'
  | 'rejected_not_host'
  | 'rejected_stale_match'
  | 'rejected_stale_connection'
  | 'rejected_not_ready'
  | 'rejected_wrong_phase';

export interface Story16HostControlResultMsg {
  readonly type: 'host_control_result';
  readonly requestId: string;
  readonly status: Story16HostControlStatus;
  readonly matchEpoch: number;
}

export type Story16ProtocolErrorCode =
  | 'malformed_message'
  | 'unknown_message_type'
  | 'not_joined'
  | 'stale_connection';

export interface Story16ProtocolErrorMsg {
  readonly type: 'protocol_error';
  readonly code: Story16ProtocolErrorCode;
  readonly detail: string;
}

export type Story16ServerMessage =
  | Story16JoinAcceptedMsg
  | Story16JoinRejectedMsg
  | Story16RoomSnapshotMsg
  | Story16TickUpdateMsg
  | Story16CommandResultMsg
  | Story16CommandResultsReplyMsg
  | Story16HostControlResultMsg
  | Story16ProtocolErrorMsg;

// ───────────────────────────── helpers ─────────────────────────────

export function story16CommandKeyString(seatId: Story16SeatId, key: Story16CommandKey): string {
  return `${seatId}:${key.matchEpoch}:${key.inputStreamEpoch}:${key.commandSeq}`;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function isNonNegInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}
function isPosInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
}
function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}
function isShortStr(v: unknown, max = 64): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= max;
}
function isFence(m: Record<string, unknown>): boolean {
  return (
    isPosInt(m.matchEpoch) &&
    isPosInt(m.connectionEpoch) &&
    isNonNegInt(m.inputStreamEpoch) &&
    isShortStr(m.actorId, 16)
  );
}
function isCommandKey(v: unknown): v is Story16CommandKey {
  return isObj(v) && isPosInt(v.matchEpoch) && isNonNegInt(v.inputStreamEpoch) && isPosInt(v.commandSeq);
}
const STAGES: readonly string[] = ['balloon', 'balloon_storm', 'descent', 'sushi_restaurant_after_crash'];

/**
 * Structural validation of an untrusted, already JSON-decoded client message. Returns the typed
 * message or null (the room answers `protocol_error: malformed_message`). Semantic fences are
 * checked by the room.
 */
export function parseStory16ClientMessage(raw: unknown): Story16ClientMessage | null {
  if (!isObj(raw) || typeof raw.type !== 'string') return null;
  const m = raw;
  switch (m.type) {
    case 'join_room':
      return isShortStr(m.protocolVersion) &&
        isShortStr(m.levelId) &&
        isShortStr(m.ruleModuleId, 128) &&
        isShortStr(m.roomCode, 16) &&
        (m.displayName === undefined || (typeof m.displayName === 'string' && m.displayName.length <= 32))
        ? (m as unknown as Story16JoinRoomMsg)
        : null;
    case 'reconnect_seat':
      return isShortStr(m.protocolVersion) && isShortStr(m.roomCode, 16) && isShortStr(m.seatToken, 128)
        ? (m as unknown as Story16ReconnectSeatMsg)
        : null;
    case 'leave_room':
    case 'request_snapshot':
      return m as unknown as Story16ClientMessage;
    case 'set_ready':
      return isPosInt(m.connectionEpoch) && typeof m.ready === 'boolean'
        ? (m as unknown as Story16SetReadyMsg)
        : null;
    case 'host_control': {
      if (!isShortStr(m.requestId) || !isPosInt(m.matchEpoch) || !isPosInt(m.connectionEpoch) || !isObj(m.body)) {
        return null;
      }
      const b = m.body;
      const okBody =
        b.control === 'start_round' ||
        b.control === 'restart_round' ||
        (b.control === 'set_plate_return_mode' && (b.mode === 'clean' || b.mode === 'dirty')) ||
        (b.control === 'transition_stage' && typeof b.stage === 'string' && STAGES.includes(b.stage));
      return okBody ? (m as unknown as Story16HostControlMsg) : null;
    }
    case 'move_frame':
      return isFence(m) && isPosInt(m.moveSeq) && isFiniteNum(m.dirX) && isFiniteNum(m.dirZ)
        ? (m as unknown as Story16MoveFrameMsg)
        : null;
    case 'kitchen_command':
      return isFence(m) && isPosInt(m.commandSeq) && (m.command === 'interact' || m.command === 'work')
        ? (m as unknown as Story16KitchenCommandMsg)
        : null;
    case 'query_command_results':
      return Array.isArray(m.keys) && m.keys.length <= 64 && m.keys.every(isCommandKey)
        ? (m as unknown as Story16QueryCommandResultsMsg)
        : null;
    default:
      return null;
  }
}
