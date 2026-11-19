import type {
  Story16CommandKey,
  Story16KitchenCommandKind,
  Story16KitchenCommandMsg,
  Story16MoveFrameMsg
} from '../protocol';
import {
  STORY16_ONLINE_MAX_PENDING_COMMANDS,
  STORY16_ONLINE_MOVE_INTENT_TTL_MS_DEV,
  story16CommandKeyString
} from '../protocol';
import type { Story16SeatId } from '../protocol';
import { GamepadInput } from '../../../visual/input/GamepadInput';
import {
  KeyboardInput,
  type DiscreteInputCommand,
  type WorkHoldInputState
} from '../../../visual/input/KeyboardInput';
import { TouchPadOverlay } from '../../../visual/input/TouchPadOverlay';

const MOVE_KEEPALIVE_INTERVAL_MS = Math.min(100, Math.floor(STORY16_ONLINE_MOVE_INTENT_TTL_MS_DEV * 0.45));
const WORK_HOLD_REPEAT_MS = 260;
const MAX_UNSETTLED_WORK_PULSE_QUEUE = 4;
const MIN_NONZERO_MOVE_HOLD_MS = 65;
const FALLBACK_POLL_INTERVAL_MS = 50;
const DIR_EPSILON = 1e-3;

const MOVE_OR_WORK_CODES: ReadonlySet<string> = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'KeyE',
  'Enter',
  'NumpadEnter',
  'KeyC',
  'KeyF',
  'Period',
  'Numpad0',
  'KeyV',
  'KeyX',
  'Escape'
]);

export interface Story16OnlineAuthorityContext {
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly seatId: Story16SeatId | null;
  readonly actorId: 'chef_1' | 'chef_2' | null;
  /** True when the room accepts discrete kitchen commands (`roomPhase === 'PLAYING'`). */
  readonly playable: boolean;
  /** True when the room accepts movement intent (`roomPhase !== 'ENDED'`). Defaults to `playable`. */
  readonly canMove?: boolean;
}

export interface OnlineInputAdapterOptions {
  readonly targetWindow?: Window;
  readonly touchContainer: HTMLElement;
  readonly onMoveFrame: (msg: Story16MoveFrameMsg) => void;
  readonly onKitchenCommand: (msg: Story16KitchenCommandMsg) => void;
  readonly onSoloSwitchBlocked?: () => void;
  readonly onInputInterrupted?: (reason: 'blur' | 'visibility_hidden' | 'disconnect' | 'cancel_key') => void;
}

function roundDirComponent(value: number): number {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || el.isContentEditable;
}

/**
 * Converts existing PC keyboard (`WASD` + arrows, `Space`/`E`/`Enter` interact, `C`/`F`/`.` work),
 * gamepad, and touch controls into authoritative-room `move_frame` intents (world XZ) and
 * discrete `kitchen_command` messages.
 *
 * Online invariants enforced here:
 * - Blocks local solo chef switching (`switch_chef` / KeyV) because P1 -> chef_1 and P2 -> chef_2 are fixed.
 * - Flushes active directional/work holds on blur, hidden tab, or disconnect.
 * - Preserves short directional key taps for at least one server tick (`MIN_NONZERO_MOVE_HOLD_MS`)
 *   and enforces a movement fence before discrete commands.
 * - Tracks unsettled `commandSeq` keys per `(matchEpoch, inputStreamEpoch)` for `query_command_results`.
 */
export class OnlineInputAdapter {
  private readonly targetWindow: Window;
  private readonly keyboard: KeyboardInput;
  private readonly gamepad: GamepadInput;
  private readonly touchPad: TouchPadOverlay;

  private readonly onMoveFrame: (msg: Story16MoveFrameMsg) => void;
  private readonly onKitchenCommand: (msg: Story16KitchenCommandMsg) => void;
  private readonly onSoloSwitchBlocked?: () => void;
  private readonly onInputInterrupted?: (
    reason: 'blur' | 'visibility_hidden' | 'disconnect' | 'cancel_key'
  ) => void;

  private authority: Story16OnlineAuthorityContext | null = null;
  private inputStreamEpoch = 0;
  private moveSeq = 0;
  private commandSeq = 0;

  private lastCameraYawRad = (35 * Math.PI) / 180;
  private lastPolledAtMs = 0;
  private lastSentDirX = 0;
  private lastSentDirZ = 0;
  private lastSentMoveMag = 0;
  private lastNonZeroMoveSentAtMs = 0;
  private lastMoveSentAtMs = 0;

  private extraDotHeld = false;
  private extraWorkSessionBump = 0;
  private readonly extraCommands: DiscreteInputCommand[] = [];

  private lastWorkInterruptCount = -1;
  private activeWorkHoldSessionKey = '';
  private lastWorkPulseAtMs = 0;

  private readonly unsettledCommands = new Map<string, Story16CommandKey>();
  private fallbackTimerId: number | null = null;
  private disposed = false;

  private readonly onWindowKeyDown = (ev: KeyboardEvent): void => {
    if (this.disposed || isEditableTarget(ev.target)) return;

    const ctx = this.authority;
    const canAct = Boolean(ctx?.playable);
    const canMove = Boolean(ctx && (ctx.canMove ?? ctx.playable));

    if (!ev.repeat && canAct) {
      if (ev.code === 'Enter' || ev.code === 'NumpadEnter') {
        // Only hijack Enter for gameplay interaction when focus is not on a UI button/link.
        const tag = (ev.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'A') {
          ev.preventDefault();
          this.extraCommands.push('interact_pickup_putdown');
        }
      } else if (ev.code === 'Period' || ev.code === 'Numpad0') {
        ev.preventDefault();
        this.extraDotHeld = true;
        this.extraWorkSessionBump += 1;
        this.extraCommands.push('chop');
      }
    }

    if ((canMove || canAct) && MOVE_OR_WORK_CODES.has(ev.code)) {
      this.pollAndDispatch(this.lastCameraYawRad, performance.now());
    }
  };

  private readonly onWindowKeyUp = (ev: KeyboardEvent): void => {
    if (ev.code === 'Period' || ev.code === 'Numpad0') {
      this.extraDotHeld = false;
    }
    if (this.disposed) return;
    const ctx = this.authority;
    if (ctx && (ctx.canMove ?? ctx.playable) && MOVE_OR_WORK_CODES.has(ev.code)) {
      this.pollAndDispatch(this.lastCameraYawRad, performance.now());
    }
  };

  private readonly onWindowBlur = (): void => {
    this.neutralizeAndRotateStream('blur');
  };

  private readonly onVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.neutralizeAndRotateStream('visibility_hidden');
    }
  };

  constructor(options: OnlineInputAdapterOptions) {
    this.targetWindow = options.targetWindow ?? window;
    this.onMoveFrame = options.onMoveFrame;
    this.onKitchenCommand = options.onKitchenCommand;
    this.onSoloSwitchBlocked = options.onSoloSwitchBlocked;
    this.onInputInterrupted = options.onInputInterrupted;

    this.keyboard = new KeyboardInput(this.targetWindow, 'solo');
    this.gamepad = new GamepadInput(0);
    this.touchPad = new TouchPadOverlay(options.touchContainer);

    // Story 1-6 online mode does not allow throw or local chef switching.
    this.touchPad.setThrowAvailability(false, false);
    this.hideUnsupportedTouchButtons();

    this.targetWindow.addEventListener('keydown', this.onWindowKeyDown);
    this.targetWindow.addEventListener('keyup', this.onWindowKeyUp);
    this.targetWindow.addEventListener('blur', this.onWindowBlur);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }

    // Fallback poll ensures movement keepalive & tap release work even when RAF is throttled.
    this.fallbackTimerId = this.targetWindow.setInterval(() => {
      if (this.disposed) return;
      const nowMs = performance.now();
      if (nowMs - this.lastPolledAtMs >= FALLBACK_POLL_INTERVAL_MS - 5) {
        this.pollAndDispatch(this.lastCameraYawRad, nowMs);
      }
    }, FALLBACK_POLL_INTERVAL_MS);
  }

  public getInputStreamEpoch(): number {
    return this.inputStreamEpoch;
  }

  public getPendingCommandCount(): number {
    return this.unsettledCommands.size;
  }

  public getUnsettledCommandKeys(matchEpoch?: number): readonly Story16CommandKey[] {
    const out: Story16CommandKey[] = [];
    for (const key of this.unsettledCommands.values()) {
      if (matchEpoch === undefined || key.matchEpoch === matchEpoch) {
        out.push(key);
      }
    }
    return out;
  }

  public markCommandSettled(key: Story16CommandKey): void {
    const seatId = this.authority?.seatId ?? 'P1';
    this.unsettledCommands.delete(story16CommandKeyString(seatId, key));
    for (const [entryKey, stored] of this.unsettledCommands.entries()) {
      if (
        stored.matchEpoch === key.matchEpoch &&
        stored.inputStreamEpoch === key.inputStreamEpoch &&
        stored.commandSeq === key.commandSeq
      ) {
        this.unsettledCommands.delete(entryKey);
      }
    }
  }

  public setAuthorityContext(next: Story16OnlineAuthorityContext | null): void {
    const prev = this.authority;
    const epochOrSeatChanged =
      prev?.matchEpoch !== next?.matchEpoch ||
      prev?.connectionEpoch !== next?.connectionEpoch ||
      prev?.actorId !== next?.actorId ||
      prev?.seatId !== next?.seatId;

    if (prev?.matchEpoch !== next?.matchEpoch) {
      this.unsettledCommands.clear();
    }

    const wasMovable = prev ? (prev.canMove ?? prev.playable) : false;
    const isMovable = next ? (next.canMove ?? next.playable) : false;

    if (wasMovable && !isMovable && !epochOrSeatChanged) {
      this.emitNeutralMoveOnCurrentStream();
      this.clearAllDevices();
    }

    this.authority = next;

    if (epochOrSeatChanged) {
      this.rotateStream();
      this.clearAllDevices();
    }
  }

  public handleDisconnect(): void {
    this.neutralizeAndRotateStream('disconnect');
  }

  public setPortraitLayout(isPortrait: boolean): void {
    this.touchPad.setPortraitLayout(isPortrait);
  }

  public setTouchPadForceVisible(force: boolean): void {
    this.touchPad.setForceVisible(force);
  }

  public isTouchPadForceVisible(): boolean {
    return this.touchPad.isForceVisible();
  }

  public triggerInteract(): void {
    const ctx = this.authority;
    if (!ctx || !ctx.playable || !ctx.actorId || ctx.matchEpoch <= 0 || ctx.connectionEpoch <= 0) {
      return;
    }
    this.emitKitchenCommand(ctx, 'interact');
  }

  public triggerWork(): void {
    const ctx = this.authority;
    if (!ctx || !ctx.playable || !ctx.actorId || ctx.matchEpoch <= 0 || ctx.connectionEpoch <= 0) {
      return;
    }
    this.emitKitchenCommand(ctx, 'work');
  }

  /**
   * Samples input devices, drops forbidden solo commands (e.g. `switch_chef`), and emits
   * `move_frame` + `kitchen_command` messages strictly according to server room phase.
   */
  public pollAndDispatch(cameraYawRad: number, nowMs: number): void {
    if (this.disposed) return;

    this.lastCameraYawRad = cameraYawRad;
    this.lastPolledAtMs = nowMs;
    this.gamepad.poll();

    const kbdCmds = this.keyboard.drainCommands();
    const touchCmds = this.touchPad.drainCommands();
    const gpCmds = this.gamepad.drainCommands();
    const extraCmds = this.extraCommands.splice(0, this.extraCommands.length);

    const ctx = this.authority;
    const canMove = Boolean(
      ctx &&
        (ctx.canMove ?? ctx.playable) &&
        ctx.actorId &&
        ctx.matchEpoch > 0 &&
        ctx.connectionEpoch > 0
    );
    const canAct = Boolean(
      ctx && ctx.playable && ctx.actorId && ctx.matchEpoch > 0 && ctx.connectionEpoch > 0
    );

    if (!ctx || (!canMove && !canAct)) {
      this.resetTransientSendTracking();
      return;
    }

    const combinedCmds: DiscreteInputCommand[] = [...kbdCmds, ...touchCmds, ...gpCmds, ...extraCmds];
    let cancelled = false;
    let soloSwitchAttempted = false;
    const kitchenCommandsToSend: Story16KitchenCommandKind[] = [];

    for (const cmd of combinedCmds) {
      if (cmd === 'switch_chef') {
        soloSwitchAttempted = true;
        continue;
      }
      if (cmd === 'cancel_action') {
        cancelled = true;
        continue;
      }
      if (!canAct) continue;
      if (cmd === 'interact_pickup_putdown') {
        kitchenCommandsToSend.push('interact');
        continue;
      }
      if (cmd === 'chop') {
        kitchenCommandsToSend.push('work');
        this.lastWorkPulseAtMs = nowMs;
      }
    }

    if (soloSwitchAttempted) {
      this.onSoloSwitchBlocked?.();
    }

    if (cancelled) {
      this.neutralizeAndRotateStream('cancel_key');
      return;
    }

    let worldDirX = 0;
    let worldDirZ = 0;
    if (canMove) {
      const [kbdX, kbdY] = this.keyboard.getMoveAxes();
      const [padX, padY] = this.touchPad.getMoveAxes();
      const [gpX, gpY] = this.gamepad.getMoveAxes();

      const rawScreenX = kbdX + padX + gpX;
      const rawScreenY = kbdY + padY + gpY;
      const rawMag = Math.hypot(rawScreenX, rawScreenY);

      if (rawMag > 1e-3) {
        const clampedMag = Math.min(1, rawMag);
        const nx = (rawScreenX / rawMag) * clampedMag;
        const ny = (rawScreenY / rawMag) * clampedMag;

        const sinY = Math.sin(cameraYawRad);
        const cosY = Math.cos(cameraYawRad);
        const projX = cosY * nx - sinY * ny;
        const projZ = -sinY * nx - cosY * ny;
        const projMag = Math.hypot(projX, projZ);
        const norm = projMag > 1 ? 1 / projMag : 1;
        worldDirX = roundDirComponent(projX * norm);
        worldDirZ = roundDirComponent(projZ * norm);
      }
    }

    const dirChanged =
      Math.abs(worldDirX - this.lastSentDirX) > DIR_EPSILON ||
      Math.abs(worldDirZ - this.lastSentDirZ) > DIR_EPSILON;
    const isMoving = Math.hypot(worldDirX, worldDirZ) > DIR_EPSILON;
    const keepaliveDue = isMoving && nowMs - this.lastMoveSentAtMs >= MOVE_KEEPALIVE_INTERVAL_MS;

    // Hold sub-tick key taps briefly so a quick arrow/WASD tap still reaches at least one 20 Hz server tick.
    const holdZeroForTap =
      !isMoving &&
      this.lastSentMoveMag > DIR_EPSILON &&
      kitchenCommandsToSend.length === 0 &&
      nowMs - this.lastNonZeroMoveSentAtMs < MIN_NONZERO_MOVE_HOLD_MS;

    // Optional continuous work cadence while C / F / . / Gamepad X is held
    const workState = this.readCombinedWorkHold();
    const holdInterruptTotal =
      this.keyboard.getWorkHoldInput().interruptCount + this.gamepad.getWorkHoldInput().interruptCount;
    if (this.lastWorkInterruptCount !== -1 && holdInterruptTotal > this.lastWorkInterruptCount) {
      this.activeWorkHoldSessionKey = '';
      this.extraDotHeld = false;
    }
    this.lastWorkInterruptCount = holdInterruptTotal;

    if (
      canAct &&
      workState.held &&
      !isMoving &&
      kitchenCommandsToSend.length === 0 &&
      this.unsettledCommands.size < MAX_UNSETTLED_WORK_PULSE_QUEUE
    ) {
      const sessionKey = `${workState.sessionKey}:${holdInterruptTotal}`;
      if (this.activeWorkHoldSessionKey !== sessionKey) {
        this.activeWorkHoldSessionKey = sessionKey;
        this.lastWorkPulseAtMs = nowMs;
      } else if (nowMs - this.lastWorkPulseAtMs >= WORK_HOLD_REPEAT_MS) {
        kitchenCommandsToSend.push('work');
        this.lastWorkPulseAtMs = nowMs;
      }
    } else if (!workState.held || isMoving || !canAct) {
      this.activeWorkHoldSessionKey = '';
    }

    if (canMove && ((dirChanged && !holdZeroForTap) || keepaliveDue)) {
      this.emitMoveFrame(ctx, worldDirX, worldDirZ, nowMs);
    }

    for (const command of kitchenCommandsToSend) {
      this.emitKitchenCommand(ctx, command);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.fallbackTimerId !== null) {
      this.targetWindow.clearInterval(this.fallbackTimerId);
      this.fallbackTimerId = null;
    }
    this.emitNeutralMoveOnCurrentStream();
    this.targetWindow.removeEventListener('keydown', this.onWindowKeyDown);
    this.targetWindow.removeEventListener('keyup', this.onWindowKeyUp);
    this.targetWindow.removeEventListener('blur', this.onWindowBlur);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.keyboard.dispose();
    this.gamepad.dispose();
    this.touchPad.dispose();
    this.unsettledCommands.clear();
  }

  private readCombinedWorkHold(): { readonly held: boolean; readonly sessionKey: string } {
    const kbd: WorkHoldInputState = this.keyboard.getWorkHoldInput();
    const gp: WorkHoldInputState = this.gamepad.getWorkHoldInput();
    if (this.extraDotHeld) {
      return { held: true, sessionKey: `dot${this.extraWorkSessionBump}` };
    }
    if (kbd.held && gp.held) {
      return { held: true, sessionKey: `k${kbd.sessionId}_g${gp.sessionId}` };
    }
    if (kbd.held) {
      return { held: true, sessionKey: `k${kbd.sessionId}` };
    }
    if (gp.held) {
      return { held: true, sessionKey: `g${gp.sessionId}` };
    }
    return { held: false, sessionKey: '' };
  }

  private hideUnsupportedTouchButtons(): void {
    const buttons = this.touchPad.rootEl.querySelectorAll('button');
    for (const btn of buttons) {
      const text = btn.textContent ?? '';
      if (text.includes('셰프 전환') || text.includes('대시')) {
        btn.disabled = true;
        btn.style.display = 'none';
      }
    }
  }

  private neutralizeAndRotateStream(
    reason: 'blur' | 'visibility_hidden' | 'disconnect' | 'cancel_key'
  ): void {
    this.clearAllDevices();
    if (reason !== 'disconnect') {
      this.emitNeutralMoveOnCurrentStream();
    }
    this.rotateStream();
    this.onInputInterrupted?.(reason);
  }

  private emitNeutralMoveOnCurrentStream(): void {
    const ctx = this.authority;
    const canMove = Boolean(ctx && (ctx.canMove ?? ctx.playable));
    if (!ctx || !canMove || !ctx.actorId || ctx.matchEpoch <= 0 || ctx.connectionEpoch <= 0) {
      return;
    }
    if (this.lastSentMoveMag > DIR_EPSILON) {
      this.emitMoveFrame(ctx, 0, 0, performance.now());
    }
  }

  private rotateStream(): void {
    this.inputStreamEpoch += 1;
    this.moveSeq = 0;
    this.commandSeq = 0;
    this.resetTransientSendTracking();
  }

  private resetTransientSendTracking(): void {
    this.lastSentDirX = 0;
    this.lastSentDirZ = 0;
    this.lastSentMoveMag = 0;
    this.lastMoveSentAtMs = 0;
    this.lastNonZeroMoveSentAtMs = 0;
    this.activeWorkHoldSessionKey = '';
  }

  private clearAllDevices(): void {
    this.extraDotHeld = false;
    this.extraCommands.length = 0;
    this.keyboard.clearAllInput();
    this.gamepad.clearAllInput();
    this.touchPad.clearAllInput();
  }

  private emitMoveFrame(
    ctx: Story16OnlineAuthorityContext,
    dirX: number,
    dirZ: number,
    nowMs: number
  ): void {
    if (!ctx.actorId) return;
    this.moveSeq += 1;
    this.lastSentDirX = dirX;
    this.lastSentDirZ = dirZ;
    this.lastSentMoveMag = Math.hypot(dirX, dirZ);
    this.lastMoveSentAtMs = nowMs;
    if (this.lastSentMoveMag > DIR_EPSILON) {
      this.lastNonZeroMoveSentAtMs = nowMs;
    }

    this.onMoveFrame({
      type: 'move_frame',
      matchEpoch: ctx.matchEpoch,
      connectionEpoch: ctx.connectionEpoch,
      inputStreamEpoch: this.inputStreamEpoch,
      actorId: ctx.actorId,
      moveSeq: this.moveSeq,
      dirX,
      dirZ
    });
  }

  private emitKitchenCommand(
    ctx: Story16OnlineAuthorityContext,
    command: Story16KitchenCommandKind
  ): void {
    if (!ctx.actorId || !ctx.seatId) return;
    this.commandSeq += 1;
    const seq = this.commandSeq;
    const key: Story16CommandKey = {
      matchEpoch: ctx.matchEpoch,
      inputStreamEpoch: this.inputStreamEpoch,
      commandSeq: seq
    };
    const keyStr = story16CommandKeyString(ctx.seatId, key);
    this.unsettledCommands.set(keyStr, key);
    while (this.unsettledCommands.size > STORY16_ONLINE_MAX_PENDING_COMMANDS) {
      const oldest = this.unsettledCommands.keys().next().value;
      if (oldest === undefined) break;
      this.unsettledCommands.delete(oldest);
    }

    this.onKitchenCommand({
      type: 'kitchen_command',
      matchEpoch: ctx.matchEpoch,
      connectionEpoch: ctx.connectionEpoch,
      inputStreamEpoch: this.inputStreamEpoch,
      actorId: ctx.actorId,
      commandSeq: seq,
      command
    });
  }
}
