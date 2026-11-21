import type { WorkHoldInputState } from './KeyboardInput';

type WorkSource = 'keyboard' | 'gamepad';

const releasedInput = (): WorkHoldInputState => ({ held: false, sessionId: 0, interruptCount: 0 });

/**
 * Gives independently numbered keyboard/pad work sessions one continuous identity.
 * A fresh press takes ownership; releasing that source never revives an older held source.
 * The app calls update from its existing frame, and reset on pause/retry/mode changes.
 */
export class WorkHoldInputMux {
  private previous: Record<WorkSource, WorkHoldInputState> = {
    keyboard: releasedInput(),
    gamepad: releasedInput()
  };
  private activeSource: WorkSource | null = null;
  private sessionId = 0;
  private interruptCount = 0;

  public update(keyboard: WorkHoldInputState, gamepad: WorkHoldInputState): WorkHoldInputState {
    const current: Record<WorkSource, WorkHoldInputState> = { keyboard, gamepad };
    const active = this.activeSource;
    if (active !== null) {
      const input = current[active];
      if (!input.held || input.interruptCount !== this.previous[active].interruptCount) {
        this.activeSource = null;
        this.interruptCount += 1;
      }
    }

    const keyboardPressed = keyboard.held && keyboard.sessionId !== this.previous.keyboard.sessionId;
    const gamepadPressed = gamepad.held && gamepad.sessionId !== this.previous.gamepad.sessionId;
    // Simultaneous fresh presses have a deterministic keyboard priority.
    const freshSource: WorkSource | null = keyboardPressed ? 'keyboard' : gamepadPressed ? 'gamepad' : null;
    if (freshSource !== null) {
      if (this.activeSource !== null) this.interruptCount += 1;
      this.activeSource = freshSource;
      this.sessionId += 1;
    }

    this.previous = { keyboard: { ...keyboard }, gamepad: { ...gamepad } };
    return this.getState();
  }

  public getState(): WorkHoldInputState {
    return {
      held: this.activeSource !== null,
      sessionId: this.sessionId,
      interruptCount: this.interruptCount
    };
  }

  public reset(): void {
    this.activeSource = null;
    this.interruptCount += 1;
    // Keep source counters: a key still held across reset cannot start a fresh session.
  }
}
