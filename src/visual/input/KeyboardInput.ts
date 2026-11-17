export type DiscreteInputCommand =
  | 'interact_pickup_putdown'
  | 'chop'
  | 'throw'
  | 'toggle_throw_target'
  | 'cancel_action'
  | 'toggle_dev_panel'
  /** Shift: short directional dash (authored movement tuning). */
  | 'dash'
  /** V: switch the active chef (two-chef kitchen). */
  | 'switch_chef'
  /** P: local single-play pause / resume. */
  | 'toggle_pause';

/**
 * PC Keyboard input handler with automatic state flush on `blur` and `visibilitychange`
 * so keys never stick across tab switches (Card T26, Scenario V11).
 */
/**
 * Continuous work-key (C/F) state for tools that act while held (bellows only).
 * `sessionId` increases on every fresh (non-repeat) C/F press; `interruptCount` increases on
 * cancel (X/Escape), blur, hidden tab and clearAllInput, so consumers can end a held session at once
 * and refuse to resume it until a new press.
 */
export interface WorkHoldInputState {
  readonly held: boolean;
  readonly sessionId: number;
  readonly interruptCount: number;
}

export class KeyboardInput {
  private readonly heldCodes = new Set<string>();
  private readonly commandQueue: DiscreteInputCommand[] = [];
  private disposed = false;
  private workHoldSessionId = 0;
  private inputInterruptCount = 0;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.code === 'Tab' || e.code === 'Backquote') {
      e.preventDefault();
      if (!e.repeat) this.commandQueue.push('toggle_dev_panel');
      return;
    }

    this.heldCodes.add(e.code);
    if (e.repeat) return;

    switch (e.code) {
      case 'Space':
      case 'KeyE':
        e.preventDefault();
        this.commandQueue.push('interact_pickup_putdown');
        break;
      case 'KeyC':
      case 'KeyF':
        // One discrete chop command per fresh press (unchanged); also opens a new held session.
        this.workHoldSessionId += 1;
        this.commandQueue.push('chop');
        break;
      case 'KeyT':
      case 'KeyQ':
        this.commandQueue.push('throw');
        break;
      case 'KeyG':
        this.commandQueue.push('toggle_throw_target');
        break;
      case 'KeyV':
        this.commandQueue.push('switch_chef');
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        e.preventDefault();
        this.commandQueue.push('dash');
        break;
      case 'KeyP':
        // Text fields never reach here (INPUT/SELECT/TEXTAREA return early above).
        this.commandQueue.push('toggle_pause');
        break;
      case 'KeyX':
      case 'Escape':
        this.commandQueue.push('cancel_action');
        // Cancel ends any held work session; a still-held C/F needs a new press to resume.
        this.heldCodes.delete('KeyC');
        this.heldCodes.delete('KeyF');
        this.inputInterruptCount += 1;
        break;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.heldCodes.delete(e.code);
  };

  private readonly onBlurOrHide = (): void => {
    this.clearAllInput();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAllInput();
    }
  };

  constructor(private readonly targetWindow: Window = window) {
    this.targetWindow.addEventListener('keydown', this.onKeyDown);
    this.targetWindow.addEventListener('keyup', this.onKeyUp);
    this.targetWindow.addEventListener('blur', this.onBlurOrHide);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public isWorkHeld(): boolean {
    return this.heldCodes.has('KeyC') || this.heldCodes.has('KeyF');
  }

  public getWorkHoldInput(): WorkHoldInputState {
    return {
      held: this.isWorkHeld(),
      sessionId: this.workHoldSessionId,
      interruptCount: this.inputInterruptCount
    };
  }

  public getMoveAxes(): readonly [number, number] {
    let x = 0;
    let y = 0;
    if (this.heldCodes.has('KeyA') || this.heldCodes.has('ArrowLeft')) x -= 1;
    if (this.heldCodes.has('KeyD') || this.heldCodes.has('ArrowRight')) x += 1;
    if (this.heldCodes.has('KeyS') || this.heldCodes.has('ArrowDown')) y -= 1;
    if (this.heldCodes.has('KeyW') || this.heldCodes.has('ArrowUp')) y += 1;
    return [x, y];
  }

  public drainCommands(): DiscreteInputCommand[] {
    if (this.commandQueue.length === 0) return [];
    return this.commandQueue.splice(0, this.commandQueue.length);
  }

  public clearAllInput(): void {
    this.heldCodes.clear();
    this.commandQueue.length = 0;
    this.inputInterruptCount += 1;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearAllInput();
    this.targetWindow.removeEventListener('keydown', this.onKeyDown);
    this.targetWindow.removeEventListener('keyup', this.onKeyUp);
    this.targetWindow.removeEventListener('blur', this.onBlurOrHide);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }
}
