/**
 * Online 2-player input adapter for Story 1-6.
 *
 * Converts an already-polled local frame (keyboard / touch / gamepad, normally produced by
 * `LocalCoopInputRouter`) into the two packet families the authoritative room expects:
 * movement frames and discrete kitchen commands. The adapter never reads devices, never
 * touches the DOM and never mutates game state; it only normalizes, sequences and fences.
 *
 * Fencing rules:
 * - `matchEpoch` is fixed for the match. `connectionEpoch` changes on every reconnect and
 *   `inputStreamEpoch` changes whenever the local input pipeline is rebuilt.
 * - `moveSeq` / `commandSeq` are monotonic for the lifetime of the adapter and are never reset
 *   by a reconnect; the epochs fence stale packets instead.
 * - While disconnected nothing is queued. A disconnect transition returns exactly one neutral
 *   move frame (dx = 0, dz = 0, dash = false) and drops everything the previous connection had
 *   not sent, so old movement is never flushed after a reconnect.
 * - Solo chef switching is not part of online 2-player play: `requestSwitchChef()` always
 *   reports the blocking reason instead of switching.
 */

export type OnlineChefCommandKind = 'interact' | 'chop' | 'throw' | 'ready' | 'start';

export const ONLINE_CHEF_COMMAND_KINDS: readonly OnlineChefCommandKind[] = [
  'interact',
  'chop',
  'throw',
  'ready',
  'start',
];

export interface OnlineMoveFrame {
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  readonly moveSeq: number;
  readonly dx: number;
  readonly dz: number;
  readonly dash: boolean;
}

export interface OnlineCommandPacket {
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  readonly actorId: string;
  readonly commandSeq: number;
  readonly kind: OnlineChefCommandKind;
}

/** One polled local frame, independent of the device that produced it. */
export interface OnlineInputSample {
  /** -1..1 strafe axis (keyboard / touch / gamepad). */
  readonly moveX: number;
  /** -1..1 forward axis. */
  readonly moveY: number;
  readonly dash?: boolean;
  readonly commands?: readonly OnlineChefCommandKind[];
  /** True when the local device asked to switch the solo chef (always blocked online). */
  readonly switchChef?: boolean;
}

export interface OnlineInputAdapterOptions {
  readonly matchEpoch: number;
  /** Seat chef id assigned by the room (`chef_1` / `chef_2`); commands are rejected until set. */
  readonly actorId: string;
  readonly connectionEpoch?: number;
  readonly inputStreamEpoch?: number;
}

export type OnlineSwitchChefBlockReason = 'online_two_player_fixed_seat';

export interface OnlineSwitchChefResult {
  readonly allowed: false;
  readonly reason: OnlineSwitchChefBlockReason;
}

export type OnlineInputRejectReason = 'disconnected' | 'no-seat';

export interface OnlineInputPushResult {
  /** False when the frame was dropped (disconnected or no seat bound). */
  readonly accepted: boolean;
  readonly rejectedBecause: OnlineInputRejectReason | null;
  readonly move: OnlineMoveFrame | null;
  readonly commands: readonly OnlineCommandPacket[];
  /** Present when the sample asked for a solo chef switch. */
  readonly switchChef: OnlineSwitchChefResult | null;
}

export interface OnlineOutboundInput {
  readonly moves: readonly OnlineMoveFrame[];
  readonly commands: readonly OnlineCommandPacket[];
}

export type OnlineAckStatus = 'acked' | 'stale-connection' | 'unknown';

export interface OnlineAckResult {
  readonly status: OnlineAckStatus;
  /** The acknowledged packet, or null for stale / unknown acks. */
  readonly command: OnlineCommandPacket | null;
}

export interface OnlineMappedLocalCommands {
  readonly commands: readonly OnlineChefCommandKind[];
  readonly dash: boolean;
  readonly switchChef: boolean;
}

/** Local gameplay command names from `KeyboardInput` / `GamepadInput` → online packet kinds. */
const LOCAL_COMMAND_MAP = new Map<string, OnlineChefCommandKind>([
  ['interact_pickup_putdown', 'interact'],
  ['chop', 'chop'],
  ['throw', 'throw'],
]);

function isOnlineChefCommandKind(value: string): value is OnlineChefCommandKind {
  return (ONLINE_CHEF_COMMAND_KINDS as readonly string[]).includes(value);
}

function clampAxis(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

/**
 * Maps one local command list to online kinds. Pause, dev panel, throw-target and cancel stay
 * local; dash is folded into the movement frame; solo chef switching is reported separately so
 * the caller can surface the block reason.
 */
export function mapLocalCommandsToOnline(commands: readonly string[]): OnlineMappedLocalCommands {
  const mapped: OnlineChefCommandKind[] = [];
  let dash = false;
  let switchChef = false;
  for (const command of commands) {
    if (command === 'dash') {
      dash = true;
      continue;
    }
    if (command === 'switch_chef') {
      switchChef = true;
      continue;
    }
    const kind = LOCAL_COMMAND_MAP.get(command);
    if (kind) mapped.push(kind);
  }
  return { commands: mapped, dash, switchChef };
}

export class OnlineInputAdapter {
  public readonly matchEpoch: number;
  private actorIdValue: string;
  private connectionEpochValue: number;
  private inputStreamEpochValue: number;
  private moveSeqValue = 0;
  private commandSeqValue = 0;
  private connected = true;
  private readonly outboundMoves: OnlineMoveFrame[] = [];
  private readonly outboundCommands: OnlineCommandPacket[] = [];
  private readonly pendingCommands = new Map<number, OnlineCommandPacket>();

  constructor(options: OnlineInputAdapterOptions) {
    this.matchEpoch = options.matchEpoch;
    this.actorIdValue = options.actorId.trim();
    this.connectionEpochValue = options.connectionEpoch ?? 0;
    this.inputStreamEpochValue = options.inputStreamEpoch ?? 0;
  }

  public get actorId(): string {
    return this.actorIdValue;
  }

  public get connectionEpoch(): number {
    return this.connectionEpochValue;
  }

  public get inputStreamEpoch(): number {
    return this.inputStreamEpochValue;
  }

  public get moveSeq(): number {
    return this.moveSeqValue;
  }

  public get commandSeq(): number {
    return this.commandSeqValue;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public hasSeat(): boolean {
    return this.actorIdValue.length > 0;
  }

  /**
   * Re-binds the local seat. Seats are assigned by the room before play; re-binding drops
   * packets that were never handed to the transport so they cannot reach the new seat.
   * Already sent commands stay tracked for their acks.
   */
  public setActorId(actorId: string): void {
    const next = actorId.trim();
    if (next === this.actorIdValue) return;
    this.actorIdValue = next;
    this.outboundMoves.length = 0;
    this.outboundCommands.length = 0;
  }

  /**
   * Converts one polled local frame. Movement is always normalized to a unit vector (magnitude
   * <= 1) and dash only survives when the frame actually moves.
   */
  public pushLocalSample(sample: OnlineInputSample): OnlineInputPushResult {
    const switchChef = sample.switchChef === true ? this.requestSwitchChef() : null;
    if (!this.connected) {
      return { accepted: false, rejectedBecause: 'disconnected', move: null, commands: [], switchChef };
    }
    if (!this.hasSeat()) {
      return { accepted: false, rejectedBecause: 'no-seat', move: null, commands: [], switchChef };
    }

    const move = this.createMoveFrame(sample);
    this.outboundMoves.push(move);

    const commands: OnlineCommandPacket[] = [];
    for (const kind of sample.commands ?? []) {
      if (!isOnlineChefCommandKind(kind)) continue;
      const packet = this.createCommandPacket(kind);
      this.outboundCommands.push(packet);
      this.pendingCommands.set(packet.commandSeq, packet);
      commands.push(packet);
    }
    return { accepted: true, rejectedBecause: null, move, commands, switchChef };
  }

  /** Drains everything queued since the last call. Call once per transport tick. */
  public takeOutbound(): OnlineOutboundInput {
    const moves = this.outboundMoves.splice(0, this.outboundMoves.length);
    const commands = this.outboundCommands.splice(0, this.outboundCommands.length);
    return { moves, commands };
  }

  /** True while anything produced by `pushLocalSample` has not been drained yet. */
  public hasUnsentInput(): boolean {
    return this.outboundMoves.length > 0 || this.outboundCommands.length > 0;
  }

  /**
   * Connection lost: drops unsent movement/commands from the old connection and returns the
   * single neutral frame that must be emitted for this transition. Returns null when already
   * disconnected (one neutral frame per transition).
   *
   * Commands that were already sent stay pending: they are unresolved, not unsent, and the
   * reconnect path reconciles them through `getPendingCommands()`. Acks for them keep the old
   * `connectionEpoch` and are ignored by `acknowledgeCommand()`.
   */
  public handleDisconnect(): OnlineMoveFrame | null {
    if (!this.connected) return null;
    this.connected = false;
    this.outboundMoves.length = 0;
    this.outboundCommands.length = 0;
    return this.createNeutralFrame();
  }

  /**
   * Connection restored: advances `connectionEpoch` (and `inputStreamEpoch` unless the server
   * supplies explicit values) and discards anything queued for the previous connection.
   * Sequence numbers keep increasing so the room can fence by epoch instead of by seq.
   */
  public handleReconnect(connectionEpoch?: number, inputStreamEpoch?: number): void {
    this.connectionEpochValue =
      typeof connectionEpoch === 'number' && Number.isFinite(connectionEpoch)
        ? connectionEpoch
        : this.connectionEpochValue + 1;
    this.inputStreamEpochValue =
      typeof inputStreamEpoch === 'number' && Number.isFinite(inputStreamEpoch)
        ? inputStreamEpoch
        : this.inputStreamEpochValue + 1;
    this.connected = true;
    this.outboundMoves.length = 0;
    this.outboundCommands.length = 0;
  }

  /**
   * Rebuilds only the local input stream (device re-detection, focus loss, overlay close)
   * without a transport reconnect. Discards queued input from the previous stream.
   */
  public restartInputStream(inputStreamEpoch?: number): void {
    this.inputStreamEpochValue =
      typeof inputStreamEpoch === 'number' && Number.isFinite(inputStreamEpoch)
        ? inputStreamEpoch
        : this.inputStreamEpochValue + 1;
    this.outboundMoves.length = 0;
    this.outboundCommands.length = 0;
  }

  /** Online 2-player play never hands a seat's chef to the other player. */
  public requestSwitchChef(): OnlineSwitchChefResult {
    return { allowed: false, reason: 'online_two_player_fixed_seat' };
  }

  /**
   * Applies a server ack. Acks carrying an older `connectionEpoch` are ignored without touching
   * the pending map, so a late reply for a dropped connection cannot clear a live command.
   */
  public acknowledgeCommand(commandSeq: number, connectionEpoch: number): OnlineAckResult {
    if (connectionEpoch !== this.connectionEpochValue) {
      return { status: 'stale-connection', command: null };
    }
    const command = this.pendingCommands.get(commandSeq);
    if (!command) return { status: 'unknown', command: null };
    this.pendingCommands.delete(commandSeq);
    return { status: 'acked', command };
  }

  /** Unacknowledged commands in send order (reconnect reconciliation / diagnostics). */
  public getPendingCommands(): readonly OnlineCommandPacket[] {
    return [...this.pendingCommands.values()].sort((a, b) => a.commandSeq - b.commandSeq);
  }

  /**
   * Forgets every pending command. Call after the room's authoritative snapshot has reconciled
   * the old connection, so stale entries cannot accumulate across reconnects.
   */
  public clearPendingCommands(): void {
    this.pendingCommands.clear();
  }

  private createMoveFrame(sample: OnlineInputSample): OnlineMoveFrame {
    let dx = clampAxis(sample.moveX);
    let dz = clampAxis(sample.moveY);
    const magnitude = Math.hypot(dx, dz);
    if (magnitude > 1) {
      dx /= magnitude;
      dz /= magnitude;
    }
    const moving = dx !== 0 || dz !== 0;
    this.moveSeqValue += 1;
    return {
      matchEpoch: this.matchEpoch,
      connectionEpoch: this.connectionEpochValue,
      inputStreamEpoch: this.inputStreamEpochValue,
      moveSeq: this.moveSeqValue,
      dx,
      dz,
      dash: sample.dash === true && moving,
    };
  }

  private createNeutralFrame(): OnlineMoveFrame {
    this.moveSeqValue += 1;
    return {
      matchEpoch: this.matchEpoch,
      connectionEpoch: this.connectionEpochValue,
      inputStreamEpoch: this.inputStreamEpochValue,
      moveSeq: this.moveSeqValue,
      dx: 0,
      dz: 0,
      dash: false,
    };
  }

  private createCommandPacket(kind: OnlineChefCommandKind): OnlineCommandPacket {
    this.commandSeqValue += 1;
    return {
      matchEpoch: this.matchEpoch,
      connectionEpoch: this.connectionEpochValue,
      inputStreamEpoch: this.inputStreamEpochValue,
      actorId: this.actorIdValue,
      commandSeq: this.commandSeqValue,
      kind,
    };
  }
}
