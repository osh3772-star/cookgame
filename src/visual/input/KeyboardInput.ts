export type DiscreteInputCommand =
  | 'interact_pickup_putdown'
  | 'chop'
  | 'throw'
  | 'toggle_throw_target'
  | 'cancel_action'
  | 'toggle_dev_panel';

/**
 * PC Keyboard input handler with automatic state flush on `blur` and `visibilitychange`
 * so keys never stick across tab switches (Card T26, Scenario V11).
 */
export class KeyboardInput {
  private readonly heldCodes = new Set<string>();
  private readonly commandQueue: DiscreteInputCommand[] = [];
  private disposed = false;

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
        this.commandQueue.push('chop');
        break;
      case 'KeyT':
      case 'KeyQ':
        this.commandQueue.push('throw');
        break;
      case 'KeyG':
        this.commandQueue.push('toggle_throw_target');
        break;
      case 'KeyX':
      case 'Escape':
        this.commandQueue.push('cancel_action');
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
