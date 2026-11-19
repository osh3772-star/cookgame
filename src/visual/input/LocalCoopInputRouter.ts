import { GamepadInput } from './GamepadInput';
import type { DiscreteInputCommand, KeyboardInput, WorkHoldInputState } from './KeyboardInput';
import type { TouchPadOverlay } from './TouchPadOverlay';
import { WorkHoldInputMux } from './WorkHoldInputMux';

/**
 * Local co-op input routing for 2–4 players (`players=2|3|4`; anything else is solo).
 *
 * - `keyboard_pad`: keyboard (+ touch pad) drive P1; recognised gamepads fill P2..Pn in order.
 * - `pad_pad` (`coop=pads`): recognised gamepads fill P1..Pn in order; keyboard/touch only pause.
 * - `keyboard_keyboard` (`coop=keys`): one keyboard drives P1 (WASD) and P2 (arrows);
 *   recognised gamepads fill P3..Pn in order when 3–4 players are requested.
 * Missing devices leave their slot idle (neutral) without affecting the connected players.
 *
 * A gamepad index is assigned to at most one slot, the first time it is recognised, and keeps that
 * slot across disconnect/reconnect (no hot-swap to another chef). Disconnected slots read neutral.
 * On (re)connect the pad's held buttons are blocked until released, so nothing re-fires.
 * Axes and work holds are never summed across players. `toggle_pause` from any device is reduced to
 * one global request per frame; `switch_chef` is dropped (co-op never steals the other chef).
 */
export type LocalCoopLayout = 'keyboard_pad' | 'pad_pad' | 'keyboard_keyboard';
export type LocalCoopSlotId = 'P1' | 'P2' | 'P3' | 'P4';
export const LOCAL_COOP_SLOT_IDS: readonly LocalCoopSlotId[] = ['P1', 'P2', 'P3', 'P4'];
export type LocalCoopPlayerCount = 2 | 3 | 4;

export interface LocalCoopConfig {
  readonly layout: LocalCoopLayout;
  readonly players: LocalCoopPlayerCount;
}

export type LocalCoopDevice =
  | Readonly<{ kind: 'keyboard' }>
  | Readonly<{ kind: 'gamepad'; index: number }>;

export interface LocalCoopSlotStatus {
  readonly slot: LocalCoopSlotId;
  readonly device: LocalCoopDevice | null;
  readonly connected: boolean;
  readonly label: string | null;
}

export interface LocalCoopPlayerFrame {
  readonly slot: LocalCoopSlotId;
  readonly connected: boolean;
  readonly moveX: number;
  readonly moveY: number;
  /** Gameplay commands only (pause and chef switch are removed). */
  readonly commands: readonly DiscreteInputCommand[];
  readonly workHold: WorkHoldInputState;
}

export interface LocalCoopFrame {
  readonly players: readonly LocalCoopPlayerFrame[];
  /** One global pause/start request this frame, and whether any gamepad Start produced it. */
  readonly pauseRequested: boolean;
  readonly pauseFromGamepad: boolean;
}

const MAX_GAMEPAD_INDEX = 4;
const RELEASED: WorkHoldInputState = { held: false, sessionId: 0, interruptCount: 0 };

/** `players=2|3|4` → co-op with that many seats; anything else (missing, 1, 5, junk) → solo. */
export function parseLocalCoopConfig(search: string): LocalCoopConfig | null {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return null;
  }
  const raw = params.get('players');
  const players = raw === '2' ? 2 : raw === '3' ? 3 : raw === '4' ? 4 : null;
  if (players === null) return null;
  const coop = params.get('coop');
  return {
    layout: coop === 'pads' ? 'pad_pad' : coop === 'keys' ? 'keyboard_keyboard' : 'keyboard_pad',
    players
  };
}

/** @deprecated kept for older callers: layout only (2-player semantics). */
export function parseLocalCoopLayout(search: string): LocalCoopLayout | null {
  return parseLocalCoopConfig(search)?.layout ?? null;
}

export class LocalCoopInputRouter {
  public readonly layout: LocalCoopLayout;
  public readonly playerCount: LocalCoopPlayerCount;
  /** The seats in play (P1..Pn); unused seats never produce input. */
  public readonly slots: readonly LocalCoopSlotId[];
  private readonly pads: GamepadInput[] = [];
  private readonly padWasConnected: boolean[] = [];
  private readonly slotPad = new Map<LocalCoopSlotId, number | null>();
  private readonly padSlot = new Map<number, LocalCoopSlotId>();
  private readonly slotHold = new Map<LocalCoopSlotId, WorkHoldInputMux>();
  private disposed = false;

  constructor(
    layout: LocalCoopLayout,
    private readonly keyboard: KeyboardInput | null,
    private readonly touchPad: TouchPadOverlay | null,
    playerCount: LocalCoopPlayerCount = 2,
    private readonly secondKeyboard: KeyboardInput | null = null
  ) {
    this.layout = layout;
    this.playerCount = playerCount;
    this.slots = LOCAL_COOP_SLOT_IDS.slice(0, playerCount);
    for (let i = 0; i < MAX_GAMEPAD_INDEX; i += 1) {
      this.pads.push(new GamepadInput(i));
      this.padWasConnected.push(false);
    }
    for (const slot of LOCAL_COOP_SLOT_IDS) {
      this.slotPad.set(slot, null);
      this.slotHold.set(slot, new WorkHoldInputMux());
    }
  }

  /** Call once per frame from the existing frame owner, before `takeFrame`. */
  public poll(): void {
    if (this.disposed) return;
    for (let index = 0; index < this.pads.length; index += 1) {
      const pad = this.pads[index];
      pad.poll();
      const connected = pad.isConnected();
      if (connected && !this.padWasConnected[index]) {
        // Fresh (re)connection: block buttons already held so they cannot fire this frame.
        pad.clearAllInput();
        if (!this.padSlot.has(index)) this.assignPad(index);
      } else if (!connected && this.padWasConnected[index]) {
        // Drop any held movement, commands, or work state immediately on disconnect.
        pad.clearAllInput();
      }
      this.padWasConnected[index] = connected;
    }
  }

  private assignPad(index: number): void {
    // Recognition order fills the next free seat; P1 belongs to the keyboard in keyboard_pad
    // mode, and P1+P2 belong to the two keyboard halves in keyboard_keyboard mode.
    const candidates =
      this.layout === 'pad_pad'
        ? this.slots
        : this.layout === 'keyboard_keyboard'
          ? this.slots.filter((slot) => slot !== 'P1' && slot !== 'P2')
          : this.slots.filter((slot) => slot !== 'P1');
    const free = candidates.find((slot) => this.slotPad.get(slot) === null);
    if (!free) return; // Pads beyond the requested player count stay unassigned and ignored.
    this.slotPad.set(free, index);
    this.padSlot.set(index, free);
  }

  private deviceOf(slot: LocalCoopSlotId): LocalCoopDevice | null {
    if (this.layout === 'keyboard_pad' && slot === 'P1') return { kind: 'keyboard' };
    if (this.layout === 'keyboard_keyboard' && (slot === 'P1' || slot === 'P2')) return { kind: 'keyboard' };
    const index = this.slotPad.get(slot);
    return index === null || index === undefined ? null : { kind: 'gamepad', index };
  }

  public getSlotStatus(): readonly LocalCoopSlotStatus[] {
    return this.slots.map((slot) => {
      const device = this.deviceOf(slot);
      if (!device) return { slot, device: null, connected: false, label: null };
      if (device.kind === 'keyboard') {
        return {
          slot,
          device,
          connected: true,
          label: this.layout === 'keyboard_keyboard' && slot === 'P2' ? '키보드(방향키)' : '키보드'
        };
      }
      const pad = this.pads[device.index];
      return { slot, device, connected: pad.isConnected(), label: pad.getLabel() };
    });
  }

  /** Drains every device once and returns per-player frames + one global pause request. */
  public takeFrame(): LocalCoopFrame {
    if (this.disposed) {
      return {
        players: this.slots.map((slot) => ({
          slot,
          connected: false,
          moveX: 0,
          moveY: 0,
          commands: [],
          workHold: RELEASED
        })),
        pauseRequested: false,
        pauseFromGamepad: false
      };
    }

    const keyboardCmds = this.keyboard?.drainCommands() ?? [];
    const secondKeyboardCmds = this.secondKeyboard?.drainCommands() ?? [];
    const touchCmds = this.touchPad?.drainCommands() ?? [];
    const padCmds = this.pads.map((pad) => pad.drainCommands());
    let pauseRequested =
      keyboardCmds.includes('toggle_pause') ||
      secondKeyboardCmds.includes('toggle_pause') ||
      touchCmds.includes('toggle_pause');
    let pauseFromGamepad = false;
    padCmds.forEach((cmds, index) => {
      // Only assigned pads may pause; unassigned extra pads are ignored entirely.
      if (this.padSlot.has(index) && cmds.includes('toggle_pause')) {
        pauseRequested = true;
        pauseFromGamepad = true;
      }
    });
    const gameplay = (cmds: readonly DiscreteInputCommand[]): DiscreteInputCommand[] =>
      cmds.filter((cmd) => cmd !== 'toggle_pause' && cmd !== 'switch_chef' && cmd !== 'toggle_dev_panel');

    const players = this.slots.map((slot): LocalCoopPlayerFrame => {
      const device = this.deviceOf(slot);
      const hold = this.slotHold.get(slot)!;
      if (device?.kind === 'keyboard' && slot === 'P2') {
        // `coop=keys`: the second keyboard drives P2 alone (arrows + Enter/Period).
        // Its drained commands are routed here, never mixed with P1's keyboard.
        const kb = this.secondKeyboard;
        const [moveX, moveY] = kb?.getMoveAxes() ?? [0, 0];
        return {
          slot,
          connected: kb !== null,
          moveX,
          moveY,
          commands: gameplay(secondKeyboardCmds),
          workHold: hold.update(kb?.getWorkHoldInput() ?? RELEASED, RELEASED)
        };
      }
      if (device?.kind === 'keyboard') {
        const [kx, ky] = this.keyboard?.getMoveAxes() ?? [0, 0];
        const [tx, ty] = this.touchPad?.getMoveAxes() ?? [0, 0];
        let moveX = kx + tx;
        let moveY = ky + ty;
        const mag = Math.hypot(moveX, moveY);
        if (mag > 1) {
          moveX /= mag;
          moveY /= mag;
        }
        return {
          slot,
          connected: true,
          moveX,
          moveY,
          commands: gameplay([...keyboardCmds, ...touchCmds]),
          workHold: hold.update(this.keyboard?.getWorkHoldInput() ?? RELEASED, RELEASED)
        };
      }
      if (device?.kind === 'gamepad') {
        const pad = this.pads[device.index];
        const connected = pad.isConnected();
        const [moveX, moveY] = connected ? pad.getMoveAxes() : [0, 0];
        return {
          slot,
          connected,
          moveX,
          moveY,
          commands: connected ? gameplay(padCmds[device.index]) : [],
          // A disconnect bumps the pad's interrupt count, ending that player's hold only.
          workHold: hold.update(pad.getWorkHoldInput(), RELEASED)
        };
      }
      return { slot, connected: false, moveX: 0, moveY: 0, commands: [], workHold: hold.update(RELEASED, RELEASED) };
    });
    return { players, pauseRequested, pauseFromGamepad };
  }

  /** Returns keyboard focus to the game window after UI/control interaction. */
  public recoverFocus(): void {
    if (this.disposed) return;
    this.keyboard?.recoverFocus?.();
    this.secondKeyboard?.recoverFocus?.();
  }

  /** Join, pause/resume, retry, level switch: drop presses and require fresh presses for holds. */
  public neutralizeAll(): void {
    this.keyboard?.clearAllInput();
    this.secondKeyboard?.clearAllInput();
    if (this.touchPad) {
      if (typeof this.touchPad.clearAllInput === 'function') {
        this.touchPad.clearAllInput();
      } else {
        this.touchPad.resetStick();
      }
    }
    for (const pad of this.pads) pad.clearAllInput();
    for (const hold of this.slotHold.values()) hold.reset();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.neutralizeAll();
    for (const pad of this.pads) pad.dispose();
    this.pads.length = 0;
    this.slotPad.clear();
    this.padSlot.clear();
  }
}
