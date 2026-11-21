// Gamepad input handler compatible with KeyboardInput.ts command set.
// Standard gamepad only: A=0(interact), B=1(cancel), X=2(chop/hold), Y=3(throw),
// LB=4(switch_chef), RB=5(toggle_throw_target), RT=7(dash), Start=9(toggle_pause).
// D-pad: 12 up, 13 down, 14 left, 15 right.

import type { DiscreteInputCommand, WorkHoldInputState } from './KeyboardInput';

const BTN_A = 0;
const BTN_B = 1;
const BTN_X = 2;
const BTN_Y = 3;
const BTN_LB = 4;
const BTN_RB = 5;
const BTN_RT = 7;
const BTN_START = 9;
const DPAD_UP = 12;
const DPAD_DOWN = 13;
const DPAD_LEFT = 14;
const DPAD_RIGHT = 15;

function isGamepadButtonDown(button: GamepadButton | undefined): boolean {
  if (!button) {
    return false;
  }
  if (button.pressed === true) {
    return true;
  }
  return Number.isFinite(button.value) && button.value > 0.5;
}

export class GamepadInput {
  private readonly index: number;
  private readonly deadZone: number;
  private gamepad: Gamepad | null = null;
  private connected = false;
  private prevPressed = new Set<number>();
  private readonly blockedButtons = new Set<number>();
  private readonly commandQueue: DiscreteInputCommand[] = [];
  private moveX = 0;
  private moveY = 0;
  private xHeld = false;
  private xSessionId = 0;
  private interruptCount = 0;
  private disposed = false;

  constructor(index = 0, deadZone = 0.18) {
    if (!Number.isInteger(index) || index < 0) {
      throw new Error('index must be a non-negative integer');
    }
    if (!Number.isFinite(deadZone) || deadZone < 0 || deadZone >= 1) {
      throw new Error('deadZone must be a finite number in [0, 1)');
    }
    this.index = index;
    this.deadZone = deadZone;
  }

  public poll(): void {
    if (this.disposed) {
      return;
    }

    const gp = this.readUsableGamepadSafe();
    if (!gp) {
      this.handleUnavailableDevice();
      return;
    }

    this.connected = true;
    this.gamepad = gp;

    this.processAxes(gp);
    this.processButtons(gp);
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getLabel(): string | null {
    if (!this.connected || !this.gamepad) {
      return null;
    }
    return typeof this.gamepad.id === 'string' ? this.gamepad.id : null;
  }

  public getMoveAxes(): readonly [number, number] {
    return [this.moveX, this.moveY];
  }

  public drainCommands(): DiscreteInputCommand[] {
    if (this.commandQueue.length === 0) {
      return [];
    }
    return this.commandQueue.splice(0, this.commandQueue.length);
  }

  public getWorkHoldInput(): WorkHoldInputState {
    return {
      held: this.xHeld,
      sessionId: this.xSessionId,
      interruptCount: this.interruptCount,
    };
  }

  public clearAllInput(): void {
    this.captureBlockedButtons();
    this.neutralizeFrameState();
    this.prevPressed.clear();
    this.interruptCount += 1;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.clearAllInput();
    this.gamepad = null;
    this.connected = false;
    this.blockedButtons.clear();
  }

  private readUsableGamepadSafe(): Gamepad | null {
    if (typeof navigator === 'undefined') {
      return null;
    }
    try {
      if (typeof navigator.getGamepads !== 'function') {
        return null;
      }
      const gamepads = navigator.getGamepads();
      if (!gamepads) {
        return null;
      }
      const gp = gamepads[this.index] ?? null;
      if (!gp || !gp.connected || gp.mapping !== 'standard') {
        return null;
      }
      return gp;
    } catch {
      return null;
    }
  }

  private handleUnavailableDevice(): void {
    const wasConnected = this.connected;
    this.connected = false;
    this.gamepad = null;
    this.neutralizeFrameState();
    this.prevPressed.clear();
    this.blockedButtons.clear();
    if (wasConnected) {
      this.interruptCount += 1;
    }
  }

  private neutralizeFrameState(): void {
    this.commandQueue.length = 0;
    this.moveX = 0;
    this.moveY = 0;
    this.xHeld = false;
  }

  private captureBlockedButtons(): void {
    this.blockedButtons.clear();
    if (!this.connected) {
      return;
    }
    const gp = this.readUsableGamepadSafe() ?? this.gamepad;
    if (gp) {
      const btnCount = gp.buttons?.length ?? 0;
      for (let i = 0; i < btnCount; i++) {
        if (isGamepadButtonDown(gp.buttons[i])) {
          this.blockedButtons.add(i);
        }
      }
      return;
    }
    for (const btn of this.prevPressed) {
      this.blockedButtons.add(btn);
    }
  }

  private processAxes(gp: Gamepad): void {
    const rawX = Number.isFinite(gp.axes?.[0]) ? gp.axes[0] : 0;
    const rawY = Number.isFinite(gp.axes?.[1]) ? gp.axes[1] : 0;

    let stickX = 0;
    let stickY = 0;
    const stickMag = Math.hypot(rawX, rawY);
    if (stickMag > 0 && stickMag >= this.deadZone) {
      const remappedMag = Math.min(1, (stickMag - this.deadZone) / (1 - this.deadZone));
      stickX = (rawX / stickMag) * remappedMag;
      // Invert axis 1 so +Y is up, matching KeyboardInput.
      stickY = (-rawY / stickMag) * remappedMag;
    }

    let dpadX = 0;
    let dpadY = 0;
    if (isGamepadButtonDown(gp.buttons?.[DPAD_UP])) dpadY += 1;
    if (isGamepadButtonDown(gp.buttons?.[DPAD_DOWN])) dpadY -= 1;
    if (isGamepadButtonDown(gp.buttons?.[DPAD_LEFT])) dpadX -= 1;
    if (isGamepadButtonDown(gp.buttons?.[DPAD_RIGHT])) dpadX += 1;

    let moveX = stickX + dpadX;
    let moveY = stickY + dpadY;
    const combinedMag = Math.hypot(moveX, moveY);
    if (combinedMag > 1) {
      moveX /= combinedMag;
      moveY /= combinedMag;
    }

    this.moveX = moveX || 0;
    this.moveY = moveY || 0;
  }

  private processButtons(gp: Gamepad): void {
    const currentPressed = new Set<number>();
    const buttonCount = gp.buttons?.length ?? 0;
    for (let i = 0; i < buttonCount; i++) {
      if (isGamepadButtonDown(gp.buttons[i])) {
        currentPressed.add(i);
      }
    }

    for (const btn of this.blockedButtons) {
      if (!currentPressed.has(btn)) {
        this.blockedButtons.delete(btn);
      }
    }

    if (this.xHeld && !currentPressed.has(BTN_X)) {
      this.xHeld = false;
    }

    const cancelTriggeredThisPoll =
      currentPressed.has(BTN_B) &&
      !this.blockedButtons.has(BTN_B) &&
      !this.prevPressed.has(BTN_B);

    for (const btn of currentPressed) {
      if (this.blockedButtons.has(btn) || this.prevPressed.has(btn)) {
        continue;
      }
      if (btn === BTN_X && cancelTriggeredThisPoll) {
        // Cancel overrides work hold on the same poll and requires releasing X to resume.
        this.blockedButtons.add(BTN_X);
        continue;
      }
      this.handleButtonPress(btn, currentPressed);
    }

    this.prevPressed = currentPressed;
  }

  private handleButtonPress(btn: number, currentPressed: ReadonlySet<number>): void {
    switch (btn) {
      case BTN_A:
        this.commandQueue.push('interact_pickup_putdown');
        break;
      case BTN_B:
        this.commandQueue.push('cancel_action');
        this.xHeld = false;
        this.interruptCount += 1;
        if (currentPressed.has(BTN_X)) {
          // Held X cancelled by B must be released and pressed again to resume.
          this.blockedButtons.add(BTN_X);
        }
        break;
      case BTN_X:
        this.commandQueue.push('chop');
        this.xHeld = true;
        this.xSessionId += 1;
        break;
      case BTN_Y:
        this.commandQueue.push('throw');
        break;
      case BTN_LB:
        this.commandQueue.push('switch_chef');
        break;
      case BTN_RB:
        this.commandQueue.push('toggle_throw_target');
        break;
      case BTN_RT:
        this.commandQueue.push('dash');
        break;
      case BTN_START:
        this.commandQueue.push('toggle_pause');
        break;
    }
  }
}
