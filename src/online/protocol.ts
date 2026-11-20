// Online two-player Story 1-6: shared wire contract (pure TypeScript, no runtime dependencies).
//
// Separation required by the online hand-off (Astra_Overcooked2_온라인2인_최종인계.md):
//   connection session  ≠ player seat (P1|P2)  ≠ chef id (chef_1|chef_2)  ≠ map id  ≠ rule profile.
//   movement frames      ≠ discrete kitchen commands.
//   full snapshot        ≠ confirmed state change ≠ command result (ack) ≠ presentation event.
// The server room is the only authority for time, score, items, orders and positions; clients
// never send coordinates/score/item state as truth (`clientPos` is diagnostic only).

import type { ChefAppearanceId } from '../visual/chef/ChefVisual';
import type { Story16HeldItem, Story16StateSnapshot } from '../visual/story16/story-1-6-types';

// ---------------------------------------------------------------------------------------------
// Versions & identities
// ---------------------------------------------------------------------------------------------

/** Bumped on any incompatible wire change; join is refused on mismatch. */
export const ONLINE_PROTOCOL_VERSION = 1 as const;

/** The only map of the first online round. */
export const ONLINE_MAP_ID = 'story-1-6' as const;
export type OnlineMapId = typeof ONLINE_MAP_ID;

/** Opaque, transport-authenticated connection session (never trusted from a payload field). */
export type OnlineSessionId = string;

/** Room code shown to players (join by code). */
export type OnlineRoomCode = string;

export type OnlineSeat = 'P1' | 'P2';
export const ONLINE_SEATS: readonly OnlineSeat[] = ['P1', 'P2'];

export type OnlineChefId = 'chef_1' | 'chef_2';

/** Fixed two-player mapping: P1 → chef_1, P2 → chef_2 (no seat/chef reassignment online). */
export const ONLINE_SEAT_CHEF: Readonly<Record<OnlineSeat, OnlineChefId>> = {
  P1: 'chef_1',
  P2: 'chef_2'
};

export function onlineChefForSeat(seat: OnlineSeat): OnlineChefId {
  return ONLINE_SEAT_CHEF[seat];
}

// ---------------------------------------------------------------------------------------------
// Rule profiles (per player count) — kept apart from the map
// ---------------------------------------------------------------------------------------------

export type OnlineRuleProfileId = 'test_2p';

export interface OnlineRuleProfile {
  readonly id: OnlineRuleProfileId;
  readonly playerCount: 2;
  /**
   * Where scores come from. Original 2-player Story 1-6 scoring, timer, order cadence and star
   * thresholds are NOT measured; this profile runs the existing TEST rule module only.
   */
  readonly scoreSource: 'TEST_RULE_MODULE_UNMEASURED';
  /** Never presented as original 2-player values. */
  readonly isOriginalTwoPlayerScore: false;
  /** Unknown until captured from the original 2-player build. */
  readonly starThresholds: null;
  readonly note: string;
}

export const ONLINE_RULE_PROFILES: Readonly<Record<OnlineRuleProfileId, OnlineRuleProfile>> = {
  test_2p: {
    id: 'test_2p',
    playerCount: 2,
    scoreSource: 'TEST_RULE_MODULE_UNMEASURED',
    isOriginalTwoPlayerScore: false,
    starThresholds: null,
    note:
      'Two-player online test profile on the existing Story 1-6 TEST rule module. Original 2P ' +
      'score/timer/orders/stars are unmeasured; do not compare TEST points with original 2P scores.'
  }
};

export const ONLINE_DEFAULT_RULE_PROFILE_ID: OnlineRuleProfileId = 'test_2p';

// ---------------------------------------------------------------------------------------------
// Room lifecycle
// ---------------------------------------------------------------------------------------------

/**
 * LOBBY: seats fill, both players mark ready; P1 starts.
 * PLAYING: timer runs (started exactly once per match).
 * ENDED: round over; P1 may restart (new matchEpoch, back to LOBBY).
 * CLOSED: host gone or room disposed; no further input.
 */
export type OnlineRoomPhase = 'LOBBY' | 'PLAYING' | 'ENDED' | 'CLOSED';

export type OnlineSeatConnection = 'empty' | 'connected' | 'grace' | 'expired';

/** Default reconnect grace (seconds of server simulation time). Candidate value from the hand-off. */
export const ONLINE_RECONNECT_GRACE_SECONDS_DEFAULT = 15;

export interface OnlineJoinRequest {
  readonly protocolVersion: number;
  readonly mapId: string;
  readonly ruleProfileId: string;
  readonly chefId?: ChefAppearanceId;
}

export interface OnlineSeatPublicState {
  readonly seat: OnlineSeat;
  readonly actorId: OnlineChefId;
  /** Cosmetic appearance. The fixed actorId remains the input identity. */
  readonly chefId?: ChefAppearanceId;
  readonly occupied: boolean;
  readonly connection: OnlineSeatConnection;
  readonly ready: boolean;
  /** Seconds left before held items are returned (grace only). */
  readonly graceRemainingSeconds: number | null;
}

/** Returned only to the joining/reconnecting session. */
export interface OnlineSeatGrant {
  readonly roomCode: OnlineRoomCode;
  readonly seat: OnlineSeat;
  readonly actorId: OnlineChefId;
  readonly matchEpoch: number;
  /** New on every join/reconnect; commands from older connections are refused (STALE_EPOCH). */
  readonly connectionEpoch: number;
  /**
   * Server's current stream epoch for this seat. The client may keep it or move higher (the room
   * adopts a higher epoch and resets the move fence); lower is STALE_EPOCH. moveSeq/commandSeq may
   * keep increasing across reconnects — the connectionEpoch fences the old connection.
   */
  readonly inputStreamEpoch: number;
  readonly reconnected: boolean;
}

// ---------------------------------------------------------------------------------------------
// Input: movement frames vs kitchen commands
// ---------------------------------------------------------------------------------------------

/** Continuous stick/keys sample. Latest moveSeq wins; never carries a position. */
export interface OnlineMovementFrame {
  /** Optional discriminant (transports may route by endpoint); anything other than 'move' is refused. */
  readonly type?: 'move';
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  /** Client stream generation (e.g. after focus loss). Higher resets the moveSeq fence. */
  readonly inputStreamEpoch: number;
  /** Strictly increasing within one inputStreamEpoch. */
  readonly moveSeq: number;
  /** World-space XZ intent, each in [-1, 1] (magnitude clamped to 1). */
  readonly dx: number;
  readonly dz: number;
  /** Dash pressed in this frame (server applies cooldown). */
  readonly dash: boolean;
}

export type OnlineKitchenCommandKind =
  | 'interact'
  | 'chop'
  | 'throw'
  | 'start'
  | 'ready'
  | 'set_chef'
  | 'restart'
  /** Solo chef swap (V). Always refused online: SOLO_SWITCH_FORBIDDEN. */
  | 'switch_chef';

export interface OnlineKitchenCommand {
  /** Optional discriminant (transports may route by endpoint); anything other than 'command' is refused. */
  readonly type?: 'command';
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  /** Must equal the seat's chef; anything else is SEAT_SPOOF_REJECTED. */
  readonly actorId: string;
  /** Idempotency key within (seat, matchEpoch). Positive integer, unique per command. */
  readonly commandSeq: number;
  readonly kind: OnlineKitchenCommandKind;
  /** 'ready' only: true = ready (default), false = not ready. */
  readonly ready?: boolean;
  /** 'set_chef' only. Missing or unrecognised values resolve to the default appearance. */
  readonly chefId?: ChefAppearanceId;
  /**
   * Last moveSeq the client sent before this command. The server waits briefly (a few ticks)
   * for that movement frame so the command runs from the position the player saw.
   */
  readonly moveSeqFence?: number;
  /** Diagnostic only: where the client believed its chef was. Never used for judgement. */
  readonly clientPos?: { readonly x: number; readonly z: number };
}

export type OnlineClientMessage = OnlineMovementFrame | OnlineKitchenCommand;

// ---------------------------------------------------------------------------------------------
// Rejection codes
// ---------------------------------------------------------------------------------------------

export type OnlineRejectCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_CLOSED'
  | 'MATCH_IN_PROGRESS'
  | 'PROTOCOL_MISMATCH'
  | 'MAP_MISMATCH'
  | 'PROFILE_MISMATCH'
  | 'UNKNOWN_SESSION'
  | 'SEAT_SPOOF_REJECTED'
  | 'STALE_EPOCH'
  | 'STALE_SEQUENCE'
  | 'INVALID_PAYLOAD'
  | 'SOLO_SWITCH_FORBIDDEN'
  | 'NOT_HOST'
  | 'INVALID_PHASE'
  | 'NOT_ALL_READY'
  | 'ALREADY_STARTED'
  | 'UNSUPPORTED_COMMAND'
  | 'ACTION_FAILED'
  | 'CONNECTION_LOST'
  | 'RECONNECT_GRACE_EXPIRED';

export type OnlineJoinResult =
  | { readonly ok: true; readonly grant: OnlineSeatGrant; readonly snapshot: OnlineFullSnapshot }
  | { readonly ok: false; readonly reason: OnlineRejectCode; readonly message: string };

// ---------------------------------------------------------------------------------------------
// Results of commands (acks)
// ---------------------------------------------------------------------------------------------

/** Outcome of an executed kitchen command (engine result, summarised). */
export interface OnlineCommandOutcome {
  /** Engine action, e.g. 'pickup_ingredient', 'served_order', 'chop', 'wash', 'start', 'ready'. */
  readonly action: string;
  readonly stationId: string | null;
  readonly message: string;
  readonly scoreDelta: number;
  readonly servedOrderId: string | null;
  /** Authoritative position used for the judgement. */
  readonly serverPos: { readonly x: number; readonly z: number; readonly yawRad: number };
  /** |clientPos - serverPos| when clientPos was sent (diagnostic). */
  readonly clientPosDrift: number | null;
}

export interface OnlineCommandAck {
  readonly type: 'command_ack';
  readonly seat: OnlineSeat;
  readonly actorId: OnlineChefId;
  readonly matchEpoch: number;
  readonly commandSeq: number;
  readonly kind: OnlineKitchenCommandKind;
  /** queued: accepted, runs on a later step. applied/rejected: final and cached. */
  readonly status: 'queued' | 'applied' | 'rejected';
  /** True when this answer is the stored result of an earlier identical commandSeq. */
  readonly duplicate: boolean;
  readonly reason: OnlineRejectCode | null;
  readonly outcome: OnlineCommandOutcome | null;
  /** Confirmed state version the result belongs to (0 while queued). */
  readonly stateVersion: number;
}

export interface OnlineMovementAck {
  readonly type: 'move_ack';
  readonly accepted: boolean;
  readonly reason: OnlineRejectCode | null;
  readonly inputStreamEpoch: number;
  readonly lastAppliedMoveSeq: number;
}

// ---------------------------------------------------------------------------------------------
// Confirmed state: full snapshot vs incremental change
// ---------------------------------------------------------------------------------------------

export interface OnlineActorState {
  readonly actorId: OnlineChefId;
  readonly seat: OnlineSeat;
  readonly x: number;
  readonly z: number;
  readonly yawRad: number;
  readonly speedUnitsPerSec: number;
  readonly isMoving: boolean;
  readonly dashing: boolean;
  readonly heldItem: Story16HeldItem | null;
  readonly connection: OnlineSeatConnection;
}

/** First connection, mismatch recovery and reconnect. */
export interface OnlineFullSnapshot {
  readonly type: 'full_snapshot';
  readonly protocolVersion: typeof ONLINE_PROTOCOL_VERSION;
  /** Confirmed state version (monotonic for the room). */
  readonly version: number;
  readonly matchEpoch: number;
  readonly roomCode: OnlineRoomCode;
  readonly roomPhase: OnlineRoomPhase;
  readonly mapId: OnlineMapId;
  readonly ruleProfileId: OnlineRuleProfileId;
  readonly seats: readonly OnlineSeatPublicState[];
  readonly engineSnapshot: Story16StateSnapshot;
  readonly actors: readonly OnlineActorState[];
  /** Latest presentation event version at snapshot time (events ≤ this are already reflected). */
  readonly eventVersion: number;
  readonly serverTimeSeconds: number;
}

/**
 * Normal updates. Apply only when `baseVersion` equals the client's version; otherwise request a
 * full snapshot. `engine` carries only the top-level snapshot fields that changed.
 */
export interface OnlineStateChange {
  readonly type: 'state_change';
  readonly version: number;
  readonly baseVersion: number;
  readonly matchEpoch: number;
  readonly roomPhase: OnlineRoomPhase;
  readonly seats: readonly OnlineSeatPublicState[] | null;
  readonly actors: readonly OnlineActorState[];
  readonly engine: Partial<Story16StateSnapshot>;
  readonly serverTimeSeconds: number;
}

// ---------------------------------------------------------------------------------------------
// Presentation events (visual only — never create items or score)
// ---------------------------------------------------------------------------------------------

export type OnlinePresentationEventKind =
  | 'grip'
  | 'release'
  | 'chop'
  | 'wash'
  | 'serve'
  | 'trash'
  | 'reject'
  | 'dash'
  | 'stage_change'
  | 'round_start'
  | 'round_end'
  | 'round_restart'
  | 'seat_joined'
  | 'seat_ready'
  | 'seat_disconnected'
  | 'seat_reconnected'
  | 'seat_expired'
  | 'items_returned';

export interface OnlinePresentationEvent {
  readonly type: 'presentation_event';
  /** Strictly increasing per room; clients drop versions they already played. */
  readonly eventVersion: number;
  /** Play the effect only once the client's confirmed state reached this version. */
  readonly stateVersion: number;
  readonly matchEpoch: number;
  readonly kind: OnlinePresentationEventKind;
  readonly actorId: OnlineChefId | null;
  readonly stationId: string | null;
  /** Engine action / reason / stage / summary details for the effect. */
  readonly detail: Readonly<Record<string, string | number | boolean | null>>;
}

export type OnlineServerMessage =
  | OnlineFullSnapshot
  | OnlineStateChange
  | OnlineCommandAck
  | OnlineMovementAck
  | OnlinePresentationEvent;

/** One fixed simulation step's output, already split by kind. */
export interface OnlineStepOutput {
  readonly stateVersion: number;
  readonly stateChange: OnlineStateChange | null;
  /** Final results that became known in this step (route each to its seat). */
  readonly acks: readonly OnlineCommandAck[];
  readonly events: readonly OnlinePresentationEvent[];
}

/** Returned on reconnect: full state + final results of the seat's earlier commands. */
export interface OnlineReconnectResult {
  readonly grant: OnlineSeatGrant;
  readonly snapshot: OnlineFullSnapshot;
  /**
   * Final (applied/rejected) results for this seat in the current match, by commandSeq. Commands
   * that were still queued from the previous connection are settled as CONNECTION_LOST (never
   * replayed), so nothing is left pending across a reconnect.
   */
  readonly settledCommands: readonly OnlineCommandAck[];
}
