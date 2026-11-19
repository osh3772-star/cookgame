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
 * Which key set this instance listens to. `solo` is the unchanged single-player
 * mapping (WASD + arrows merged, all commands). Local co-op `coop=keys` splits one
 * keyboard in two: `player1` = WASD + Space/E/C/T/Shift-Left, `player2` = arrows +
 * Enter/Period/Comma/Shift-Right. Two instances never share a move key, so the two
 * chefs can never be driven by the same press.
 */
export type KeyboardBinding = 'solo' | 'player1' | 'player2';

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

const MODIFIER_KEY_CODES = new Set([
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'ContextMenu'
]);

const ARROW_KEY_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const PLAYER2_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Enter',
  'NumpadEnter',
  'Period',
  'Numpad0',
  'Comma',
  'Slash',
  'ShiftRight',
  'Backslash'
]);

const SOLO_AND_P1_BASE_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'Space',
  'KeyE',
  'KeyC',
  'KeyF',
  'KeyT',
  'KeyQ',
  'KeyG',
  'KeyV',
  'ShiftLeft',
  'KeyP',
  'KeyX',
  'Escape'
]);

const HANGUL_KEY_TO_CODE: Record<string, string> = {
  ㅈ: 'KeyW',
  ㅉ: 'KeyW',
  ㅁ: 'KeyA',
  ㄴ: 'KeyS',
  ㅇ: 'KeyD',
  ㄷ: 'KeyE',
  ㄸ: 'KeyE',
  ㅊ: 'KeyC',
  ㄹ: 'KeyF',
  ㅅ: 'KeyT',
  ㅂ: 'KeyQ',
  ㅃ: 'KeyQ',
  ㅎ: 'KeyG',
  ㅍ: 'KeyV',
  ㅔ: 'KeyP',
  ㅖ: 'KeyP',
  ㅌ: 'KeyX'
};

function ownsGameplayCode(binding: KeyboardBinding, code: string): boolean {
  if (binding === 'player2') return PLAYER2_CODES.has(code);
  if (binding === 'player1') return SOLO_AND_P1_BASE_CODES.has(code);
  return SOLO_AND_P1_BASE_CODES.has(code) || ARROW_KEY_CODES.has(code) || code === 'ShiftRight';
}

function resolveFallbackCodeFromKey(key: string, location: number): string | null {
  if (!key || key === 'Process' || key === 'Unidentified' || key === 'Dead') return null;
  if (key === ' ') return 'Space';
  if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') return key;
  if (key === 'Enter' || key === 'Escape') return key;
  if (key === '.' || key === '>') return 'Period';
  if (key === ',' || key === '<') return 'Comma';
  if (key === '/' || key === '?') return 'Slash';
  if (key === '\\' || key === '|') return 'Backslash';
  if (key === 'Shift') return location === 2 ? 'ShiftRight' : 'ShiftLeft';
  if (key.length === 1) {
    const upper = key.toUpperCase();
    if (upper >= 'A' && upper <= 'Z') return `Key${upper}`;
    if (Object.prototype.hasOwnProperty.call(HANGUL_KEY_TO_CODE, key)) {
      return HANGUL_KEY_TO_CODE[key];
    }
  }
  return null;
}

function resolveKeyboardCode(e: KeyboardEvent): string {
  if (e.code && e.code !== 'Unidentified') return e.code;
  return resolveFallbackCodeFromKey(e.key, e.location) ?? '';
}

function asElementLike(target: EventTarget | null): HTMLElement | null {
  if (!target || typeof (target as Partial<Element>).closest !== 'function') return null;
  return target as HTMLElement;
}

function isEditableOrModalTarget(target: EventTarget | null): boolean {
  const el = asElementLike(target);
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
  if (el.isContentEditable) return true;
  return el.closest('[role="dialog"], [aria-modal="true"], [contenteditable="true"], [contenteditable=""]') !== null;
}

function isInteractiveUiControl(target: EventTarget | null): boolean {
  const el = asElementLike(target);
  if (!el) return false;
  return (
    el.closest(
      'button, input, select, textarea, a[href], summary, label, [contenteditable], [role="dialog"], [aria-modal="true"], [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="slider"]'
    ) !== null
  );
}

function isNonModalButtonElement(el: HTMLElement | null): boolean {
  if (!el || isEditableOrModalTarget(el)) return false;
  return el.closest('button, a[href], summary, [role="button"]') !== null;
}

function isGameplaySurfaceTarget(target: EventTarget | null, doc: Document): boolean {
  if (target === doc || target === doc.body || target === doc.documentElement) return true;
  const el = asElementLike(target);
  if (!el || isInteractiveUiControl(el)) return false;
  return el.tagName === 'CANVAS' || el.closest('#canvas-stage') !== null;
}

export class KeyboardInput {
  private readonly heldCodes = new Set<string>();
  private readonly commandQueue: DiscreteInputCommand[] = [];
  private disposed = false;
  private workHoldSessionId = 0;
  private inputInterruptCount = 0;
  private hadDocumentFocus = true;

  private getTargetDocument(): Document | null {
    try {
      if (this.targetWindow.document) return this.targetWindow.document;
    } catch {
      // Cross-origin frame guard.
    }
    return typeof document !== 'undefined' ? document : null;
  }

  private hasDocumentFocus(): boolean {
    const doc = this.getTargetDocument();
    if (!doc || typeof doc.hasFocus !== 'function') return true;
    try {
      return doc.hasFocus();
    } catch {
      return true;
    }
  }

  private releaseAllHolds(): void {
    if (this.heldCodes.size === 0) return;
    this.heldCodes.clear();
    this.inputInterruptCount += 1;
  }

  private syncDocumentFocus(): void {
    const focused = this.hasDocumentFocus();
    if (!focused) {
      if (this.hadDocumentFocus) {
        this.hadDocumentFocus = false;
        this.releaseAllHolds();
      }
      return;
    }
    this.hadDocumentFocus = true;
  }

  private releaseNonModalControlFocus(includeEditable: boolean): void {
    const doc = this.getTargetDocument();
    if (!doc) return;
    const active = asElementLike(doc.activeElement);
    if (!active || active === doc.body || active === doc.documentElement) return;
    if (active.closest('[role="dialog"], [aria-modal="true"]') !== null) return;
    const tag = active.tagName;
    const isEditable =
      tag === 'INPUT' ||
      tag === 'SELECT' ||
      tag === 'TEXTAREA' ||
      active.isContentEditable ||
      active.closest('[contenteditable="true"], [contenteditable=""]') !== null;
    if (isEditable && !includeEditable) return;
    if (!includeEditable && !isNonModalButtonElement(active)) return;
    if (typeof active.blur === 'function') active.blur();
  }

  public recoverFocus(): void {
    if (this.disposed) return;
    this.releaseNonModalControlFocus(true);
    if (!this.hasDocumentFocus()) {
      this.releaseAllHolds();
      try {
        this.targetWindow.focus?.();
      } catch {
        // Headless or restricted iframe focus is optional.
      }
    }
    this.hadDocumentFocus = this.hasDocumentFocus();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const doc = this.getTargetDocument();
    this.hadDocumentFocus = this.hasDocumentFocus();
    const activeEl = doc?.activeElement ?? null;
    if (isEditableOrModalTarget(e.target) || isEditableOrModalTarget(activeEl)) {
      // Drop any held gameplay keys when typing in a form field or interacting with a modal dialog.
      this.releaseAllHolds();
      return;
    }

    const code = resolveKeyboardCode(e);
    if (e.ctrlKey || e.metaKey || e.altKey || MODIFIER_KEY_CODES.has(code)) {
      // Browser/OS shortcuts (Ctrl/Alt/Meta) can swallow keyup; release active holds immediately.
      this.releaseAllHolds();
      return;
    }

    if (code === 'Tab' || code === 'Backquote') {
      e.preventDefault();
      if (!e.repeat) this.commandQueue.push('toggle_dev_panel');
      return;
    }

    if (!code || !ownsGameplayCode(this.binding, code)) return;

    // Clicking or resuming back to a non-modal HUD/panel button would re-click it on Space/Arrows.
    this.releaseNonModalControlFocus(false);
    if (ARROW_KEY_CODES.has(code)) {
      e.preventDefault();
    }

    this.heldCodes.add(code);
    if (e.repeat) return;

    // `player2` owns a separate key set; its presses never reach the solo/player1 map.
    if (this.binding === 'player2') {
      switch (code) {
        case 'Enter':
        case 'NumpadEnter':
          e.preventDefault();
          this.commandQueue.push('interact_pickup_putdown');
          break;
        case 'Period':
        case 'Numpad0':
          // One discrete chop command per fresh press; also opens a new held session.
          this.workHoldSessionId += 1;
          this.commandQueue.push('chop');
          break;
        case 'Comma':
          this.commandQueue.push('throw');
          break;
        case 'Slash':
          this.commandQueue.push('toggle_throw_target');
          break;
        case 'ShiftRight':
          e.preventDefault();
          this.commandQueue.push('dash');
          break;
        case 'Backslash':
          this.commandQueue.push('cancel_action');
          // Cancel ends any held work session; a still-held Period needs a new press to resume.
          this.heldCodes.delete('Period');
          this.heldCodes.delete('Numpad0');
          this.inputInterruptCount += 1;
          break;
      }
      return;
    }

    switch (code) {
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
        // Solo and `player1` dash on Shift-Left; Shift-Right is player2's dash key.
        e.preventDefault();
        this.commandQueue.push('dash');
        break;
      case 'ShiftRight':
        // Solo keeps both Shifts as dash; `player1` ignores Shift-Right (player2's key).
        if (this.binding === 'solo') {
          e.preventDefault();
          this.commandQueue.push('dash');
        }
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
    const code = resolveKeyboardCode(e);
    if (MODIFIER_KEY_CODES.has(code)) {
      this.releaseAllHolds();
    }
    if (code) this.heldCodes.delete(code);
    const fallbackCode = resolveFallbackCodeFromKey(e.key, e.location);
    if (fallbackCode && fallbackCode !== code) {
      this.heldCodes.delete(fallbackCode);
    }

    const activeEl = this.getTargetDocument()?.activeElement ?? null;
    if (
      (code === 'Space' || fallbackCode === 'Space') &&
      this.binding !== 'player2' &&
      !isEditableOrModalTarget(e.target) &&
      !isEditableOrModalTarget(activeEl)
    ) {
      // Prevent Space keyup from activating a lingering non-modal HUD/panel button.
      e.preventDefault();
    }
  };

  private readonly onBlurOrHide = (): void => {
    this.hadDocumentFocus = false;
    this.clearAllInput();
  };

  private readonly onWindowFocus = (): void => {
    this.hadDocumentFocus = true;
    // Clear any missed key releases while unfocused before resuming play.
    this.releaseAllHolds();
  };

  private readonly onVisibilityChange = (): void => {
    const doc = this.getTargetDocument();
    if (doc?.hidden) {
      this.hadDocumentFocus = false;
      this.clearAllInput();
    }
  };

  private readonly onContextMenu = (): void => {
    this.releaseAllHolds();
  };

  private readonly onFocusIn = (e: FocusEvent): void => {
    if (isEditableOrModalTarget(e.target)) {
      this.releaseAllHolds();
    }
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    const doc = this.getTargetDocument();
    if (!doc || !isGameplaySurfaceTarget(e.target, doc)) return;
    this.recoverFocus();
  };

  constructor(
    private readonly targetWindow: Window = window,
    private readonly binding: KeyboardBinding = 'solo'
  ) {
    this.hadDocumentFocus = this.hasDocumentFocus();
    const doc = this.getTargetDocument();
    this.targetWindow.addEventListener('keydown', this.onKeyDown);
    // Capture keyup so child UI stopPropagation never traps held movement or work keys.
    this.targetWindow.addEventListener('keyup', this.onKeyUp, true);
    this.targetWindow.addEventListener('blur', this.onBlurOrHide);
    this.targetWindow.addEventListener('focus', this.onWindowFocus);
    this.targetWindow.addEventListener('pagehide', this.onBlurOrHide);
    this.targetWindow.addEventListener('contextmenu', this.onContextMenu);
    doc?.addEventListener('visibilitychange', this.onVisibilityChange);
    doc?.addEventListener('focusin', this.onFocusIn);
    doc?.addEventListener('pointerdown', this.onPointerDown, true);
  }

  public isWorkHeld(): boolean {
    this.syncDocumentFocus();
    if (this.binding === 'player2') {
      return this.heldCodes.has('Period') || this.heldCodes.has('Numpad0');
    }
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
    this.syncDocumentFocus();
    let x = 0;
    let y = 0;
    // Solo keeps the merged WASD + arrows axes; split bindings read only their own keys.
    const useWasd = this.binding !== 'player2';
    const useArrows = this.binding !== 'player1';
    if ((useWasd && this.heldCodes.has('KeyA')) || (useArrows && this.heldCodes.has('ArrowLeft'))) x -= 1;
    if ((useWasd && this.heldCodes.has('KeyD')) || (useArrows && this.heldCodes.has('ArrowRight'))) x += 1;
    if ((useWasd && this.heldCodes.has('KeyS')) || (useArrows && this.heldCodes.has('ArrowDown'))) y -= 1;
    if ((useWasd && this.heldCodes.has('KeyW')) || (useArrows && this.heldCodes.has('ArrowUp'))) y += 1;
    return [x, y];
  }

  public drainCommands(): DiscreteInputCommand[] {
    this.syncDocumentFocus();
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
    const doc = this.getTargetDocument();
    this.targetWindow.removeEventListener('keydown', this.onKeyDown);
    this.targetWindow.removeEventListener('keyup', this.onKeyUp, true);
    this.targetWindow.removeEventListener('blur', this.onBlurOrHide);
    this.targetWindow.removeEventListener('focus', this.onWindowFocus);
    this.targetWindow.removeEventListener('pagehide', this.onBlurOrHide);
    this.targetWindow.removeEventListener('contextmenu', this.onContextMenu);
    doc?.removeEventListener('visibilitychange', this.onVisibilityChange);
    doc?.removeEventListener('focusin', this.onFocusIn);
    doc?.removeEventListener('pointerdown', this.onPointerDown, true);
  }
}
