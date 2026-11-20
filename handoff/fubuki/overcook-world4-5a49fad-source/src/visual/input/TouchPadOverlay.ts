// 태블릿/터치 오버레이. 왼쪽 가상 썸스틱 + 오른쪽 액션 버튼 (Card T26, B10.3).
// 포트레이트 모드에서 전용 하단 26% 안전 영역(`V02`)에 자동 도킹, `blur`/`pointercancel` 시 활성 포인터 상태 플러시 (`V11`).
//
// 본 모듈 소유자: Hermes/OMH. 앱/Keyboard/Gamepad/다른 HUD는 다른 담당 소유.
// 소유 파일: src/visual/input/TouchPadOverlay.ts, 결과서 ops/dispatch/2026-11-17-stage16/hermes-touch-controls-result.md
import type { DiscreteInputCommand } from './KeyboardInput';

export class TouchPadOverlay {
  public readonly rootEl: HTMLDivElement;

  private readonly stickZone: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private readonly targetBtn: HTMLButtonElement;
  private readonly btnThrow: HTMLButtonElement;
  private readonly btnDash: HTMLButtonElement;
  private readonly btnSwitchChef: HTMLButtonElement;

  private activePointerId: number | null = null;
  private stickOriginX = 0;
  private stickOriginY = 0;
  private moveX = 0;
  private moveY = 0;
  private forceVisibleOnDesktop = false;
  private isPortraitMode = false;
  private readonly commandQueue: DiscreteInputCommand[] = [];
  private disposed = false;

  private readonly onWindowBlur = (): void => {
    this.clearAllInput();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAllInput();
    }
  };

  constructor(container: HTMLElement) {
    this.rootEl = document.createElement('div');
    this.rootEl.id = 'touch-controls-root';
    this.applyContainerStyle();

    // Left virtual joystick
    this.stickZone = document.createElement('div');
    this.stickZone.style.cssText = `
      position: relative;
      width: 118px;
      height: 118px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.52);
      border: 2px solid rgba(255, 255, 255, 0.28);
      touch-action: none;
      pointer-events: auto;
      display: flex;
      align-items: center;
      justify-content: center;
    `;

    this.stickKnob = document.createElement('div');
    this.stickKnob.style.cssText = `
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: rgba(248, 250, 252, 0.88);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
      pointer-events: none;
      transform: translate(0px, 0px);
    `;
    this.stickZone.appendChild(this.stickKnob);

    // Right action cluster
    const btnGrid = document.createElement('div');
    btnGrid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(2, auto);
      gap: 5px;
      pointer-events: auto;
    `;

    const makeActionBtn = (label: string, cmd: DiscreteInputCommand, accentHex: string): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = `
        min-width: 80px;
        height: 36px;
        padding: 0 10px;
        border-radius: 12px;
        border: 1px solid rgba(255,255,255,0.28);
        background: ${accentHex};
        color: #fff;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        touch-action: manipulation;
      `;
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (this.disposed) return;
        if (btn.disabled) return;
        this.commandQueue.push(cmd);
      });
      return btn;
    };

    const btnPickup = makeActionBtn('집기 / 놓기', 'interact_pickup_putdown', 'rgba(37, 99, 235, 0.86)');
    const btnChop = makeActionBtn('썰기 (Chop)', 'chop', 'rgba(22, 163, 74, 0.86)');
    this.btnThrow = makeActionBtn('던지기 (Throw)', 'throw', 'rgba(217, 119, 6, 0.88)');
    const btnCancel = makeActionBtn('동작 취소', 'cancel_action', 'rgba(185, 28, 28, 0.82)');
    this.targetBtn = makeActionBtn('목표: 조리대', 'toggle_throw_target', 'rgba(51, 65, 85, 0.86)');
    this.targetBtn.style.gridColumn = 'span 2';
    this.targetBtn.style.height = '30px';
    this.targetBtn.style.fontSize = '11px';

    // New buttons
    this.btnDash = makeActionBtn('대시', 'dash', 'rgba(120, 120, 120, 0.86)');
    this.btnSwitchChef = makeActionBtn('셰프 전환', 'switch_chef', 'rgba(255, 165, 0, 0.86)');

    // Order: pickup, chop, throw, cancel, target (span 2), dash, switch_chef
    btnGrid.append(btnPickup, btnChop, this.btnThrow, btnCancel, this.targetBtn, this.btnDash, this.btnSwitchChef);
    this.rootEl.append(this.stickZone, btnGrid);
    container.appendChild(this.rootEl);

    this.bindStickEvents();
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.refreshVisibility();
  }

  public setThrowTargetLabel(mode: 'counter' | 'floor'): void {
    this.targetBtn.textContent = mode === 'counter' ? '투척 목표: 우측 조리대' : '투척 목표: 남쪽 바닥';
  }

  public setThrowAvailability(enabled: boolean, targetModeEnabled = false): void {
    // Throw button: update display and disabled state
    if (enabled) {
      this.btnThrow.style.display = 'block';
      this.btnThrow.disabled = false;
    } else {
      this.btnThrow.style.display = 'none';
      this.btnThrow.disabled = true;
      // Remove throw command from queue (inactive when disabled)
      this.removeFromQueue('throw');
    }

    // Target button: show/hide based on enabled && targetModeEnabled
    if (enabled && targetModeEnabled) {
      this.targetBtn.style.display = 'block';
      this.targetBtn.disabled = false;
    } else {
      this.targetBtn.style.display = 'none';
      this.targetBtn.disabled = true;
      // Remove toggle_throw_target command from queue when target mode is disabled
      this.removeFromQueue('toggle_throw_target');
    }
  }

  private removeFromQueue(cmd: DiscreteInputCommand): void {
    const index = this.commandQueue.lastIndexOf(cmd);
    if (index !== -1) {
      this.commandQueue.splice(index, 1);
    }
  }

  public setPortraitLayout(isPortrait: boolean): void {
    this.isPortraitMode = isPortrait;
    this.applyContainerStyle();
    this.refreshVisibility();
  }

  public setForceVisible(force: boolean): void {
    this.forceVisibleOnDesktop = force;
    this.refreshVisibility();
  }

  public isForceVisible(): boolean {
    return this.forceVisibleOnDesktop;
  }

  public getMoveAxes(): readonly [number, number] {
    return [this.moveX, this.moveY];
  }

  public drainCommands(): DiscreteInputCommand[] {
    if (this.commandQueue.length === 0) return [];
    return this.commandQueue.splice(0, this.commandQueue.length);
  }

  /** 비우기+스틱 리셋. 일반 pointerup에는 쓰지 않음 (resetStick만 사용). blur / visibilitychange(hidden) / dispose에서 사용. */
  public clearAllInput(): void {
    this.commandQueue.length = 0;
    this.resetStick();
  }

  public resetStick(): void {
    this.activePointerId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.stickKnob.style.transform = 'translate(0px, 0px)';
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearAllInput();
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.rootEl.remove();
  }

  private refreshVisibility(): void {
    const isCoarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const shouldShow = isCoarsePointer || this.isPortraitMode || this.forceVisibleOnDesktop;
    this.rootEl.style.display = shouldShow ? 'flex' : 'none';
  }

  private applyContainerStyle(): void {
    if (this.isPortraitMode) {
      this.rootEl.style.cssText = `
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 25%;
        min-height: 156px;
        z-index: 25;
        padding: 12px 20px;
        background: rgba(15, 23, 42, 0.82);
        border-top: 1px solid rgba(255, 255, 255, 0.16);
        display: flex;
        align-items: center;
        justify-content: space-between;
        pointer-events: none;
      `;
    } else {
      this.rootEl.style.cssText = `
        position: absolute;
        left: 18px;
        right: 18px;
        bottom: 18px;
        z-index: 25;
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        pointer-events: none;
      `;
    }
  }

  private bindStickEvents(): void {
    const maxRadius = 40;

    this.stickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.stickZone.setPointerCapture(e.pointerId);
      const rect = this.stickZone.getBoundingClientRect();
      this.stickOriginX = rect.left + rect.width * 0.5;
      this.stickOriginY = rect.top + rect.height * 0.5;
      this.updateStickFromPointer(e.clientX, e.clientY, maxRadius);
    });

    this.stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      this.updateStickFromPointer(e.clientX, e.clientY, maxRadius);
    });

    const endHandler = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      this.resetStick();
    };

    this.stickZone.addEventListener('pointerup', endHandler);
    this.stickZone.addEventListener('pointercancel', endHandler);
  }

  private updateStickFromPointer(clientX: number, clientY: number, maxRadius: number): void {
    const dx = clientX - this.stickOriginX;
    const dy = clientY - this.stickOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    this.stickKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
    this.moveX = kx / maxRadius;
    this.moveY = -ky / maxRadius; // Screen up (-Y) -> forward (+Y)
  }
}
