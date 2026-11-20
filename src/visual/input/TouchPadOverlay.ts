// 태블릿/터치 오버레이. 왼쪽 가상 썸스틱 + 오른쪽 액션 버튼 (Card T26, B10.3).
// 포트레이트/좁은 모바일(390x844 등)에서 safe-area와 44px+ 터치 타깃을 반영하며 `blur`/`pointercancel` 시 상태를 플러시 (`V11`).
import type { DiscreteInputCommand } from './KeyboardInput';

export class TouchPadOverlay {
  public readonly rootEl: HTMLDivElement;

  private readonly stickZone: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private readonly btnGrid: HTMLDivElement;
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

  private readonly onWindowResize = (): void => {
    if (this.disposed) return;
    this.applyResponsiveGeometry();
  };

  constructor(container: HTMLElement) {
    this.rootEl = document.createElement('div');
    this.rootEl.id = 'touch-controls-root';
    this.rootEl.setAttribute('aria-label', '터치 조작 패드');

    // Left virtual joystick
    this.stickZone = document.createElement('div');
    this.stickZone.setAttribute('role', 'group');
    this.stickZone.setAttribute('aria-label', '이동 가상 스틱');
    this.stickZone.style.cssText = `
      position: relative;
      flex: 0 0 auto;
      width: 108px;
      height: 108px;
      border-radius: 50%;
      background: radial-gradient(circle at 50% 45%, rgba(56, 38, 27, 0.78) 0%, rgba(28, 19, 14, 0.88) 100%);
      border: 2px solid rgba(255, 228, 163, 0.52);
      box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.45), 0 4px 12px rgba(0, 0, 0, 0.35);
      touch-action: none;
      pointer-events: auto;
      user-select: none;
      -webkit-user-select: none;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
    `;

    this.stickKnob = document.createElement('div');
    this.stickKnob.style.cssText = `
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #fff8e6 0%, #f5dfb2 72%, #d4b072 100%);
      border: 2px solid #744323;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.42);
      pointer-events: none;
      transform: translate(0px, 0px);
    `;
    this.stickZone.appendChild(this.stickKnob);

    // Right action cluster
    this.btnGrid = document.createElement('div');
    this.btnGrid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 5px;
      pointer-events: auto;
      min-width: 0;
    `;

    const makeActionBtn = (
      label: string,
      cmd: DiscreteInputCommand,
      bgGradient: string,
      borderHex: string,
      textHex = '#fff8e6'
    ): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = `
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 72px;
        min-height: 44px;
        padding: 4px 8px;
        border-radius: 12px;
        border: 2px solid ${borderHex};
        background: ${bgGradient};
        color: ${textHex};
        font-family: "Pretendard", "Malgun Gothic", "Segoe UI", system-ui, sans-serif;
        font-size: 12px;
        font-weight: 800;
        line-height: 1.15;
        white-space: nowrap;
        text-shadow: ${textHex === '#2b1b10' ? 'none' : '0 1px 2px rgba(15, 23, 42, 0.65)'};
        box-shadow: 0 3px 0 rgba(19, 36, 58, 0.65), 0 4px 10px rgba(0, 0, 0, 0.28);
        cursor: pointer;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        box-sizing: border-box;
      `;
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (this.disposed || btn.disabled) return;
        this.commandQueue.push(cmd);
      });
      return btn;
    };

    const btnPickup = makeActionBtn(
      '집기·놓기',
      'interact_pickup_putdown',
      'linear-gradient(180deg, #2b8be6 0%, #1d5fa7 100%)',
      '#a8d5f2'
    );
    const btnChop = makeActionBtn(
      '썰기',
      'chop',
      'linear-gradient(180deg, #f59e0b 0%, #d97706 100%)',
      '#fde68a'
    );
    this.btnThrow = makeActionBtn(
      '던지기',
      'throw',
      'linear-gradient(180deg, #ea580c 0%, #c2410c 100%)',
      '#fed7aa'
    );
    const btnCancel = makeActionBtn(
      '취소',
      'cancel_action',
      'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
      '#fecaca'
    );
    this.targetBtn = makeActionBtn(
      '목표: 조리대',
      'toggle_throw_target',
      'linear-gradient(180deg, #4b382d 0%, #33251d 100%)',
      '#e5cfa8'
    );
    this.targetBtn.style.gridColumn = 'span 2';
    this.targetBtn.style.fontSize = '11.5px';

    this.btnDash = makeActionBtn(
      '대시',
      'dash',
      'linear-gradient(180deg, #3b6e8c 0%, #244a63 100%)',
      '#a8ccd2'
    );
    this.btnSwitchChef = makeActionBtn(
      '셰프 교대',
      'switch_chef',
      'linear-gradient(180deg, #ffd27b 0%, #eb923f 100%)',
      '#fff4d6',
      '#2b1b10'
    );

    // Order: pickup, chop, throw, cancel, target (span 2), dash, switch_chef
    this.btnGrid.append(
      btnPickup,
      btnChop,
      this.btnThrow,
      btnCancel,
      this.targetBtn,
      this.btnDash,
      this.btnSwitchChef
    );
    this.rootEl.append(this.stickZone, this.btnGrid);
    container.appendChild(this.rootEl);

    this.applyContainerStyle();
    this.applyResponsiveGeometry();
    this.bindStickEvents();
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onWindowResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.refreshVisibility();
  }

  public setThrowTargetLabel(mode: 'counter' | 'floor'): void {
    this.targetBtn.textContent = mode === 'counter' ? '목표: 조리대' : '목표: 바닥';
  }

  public setThrowAvailability(enabled: boolean, targetModeEnabled = false): void {
    this.setButtonAvailability(this.btnThrow, 'throw', enabled);
    this.setButtonAvailability(this.targetBtn, 'toggle_throw_target', enabled && targetModeEnabled);
  }

  public setThrowControlVisible(visible: boolean, targetModeEnabled = false): void {
    this.setThrowAvailability(visible, targetModeEnabled);
  }

  public setDashVisible(visible: boolean): void {
    this.setButtonAvailability(this.btnDash, 'dash', visible);
  }

  public setSwitchChefVisible(visible: boolean): void {
    this.setButtonAvailability(this.btnSwitchChef, 'switch_chef', visible);
  }

  private setButtonAvailability(
    btn: HTMLButtonElement,
    cmd: DiscreteInputCommand,
    visible: boolean
  ): void {
    if (visible) {
      btn.style.display = 'inline-flex';
      btn.style.alignItems = 'center';
      btn.style.justifyContent = 'center';
      btn.disabled = false;
      return;
    }
    btn.style.display = 'none';
    btn.disabled = true;
    this.removeFromQueue(cmd);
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
    this.applyResponsiveGeometry();
    this.refreshVisibility();
  }

  public setPortraitMode(isPortrait: boolean): void {
    this.setPortraitLayout(isPortrait);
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
    window.removeEventListener('resize', this.onWindowResize);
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
        height: auto;
        min-height: 156px;
        z-index: 25;
        box-sizing: border-box;
        padding: 8px max(12px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-bottom, 0px)) max(12px, env(safe-area-inset-left, 0px));
        background: linear-gradient(180deg, rgba(44, 29, 20, 0.90) 0%, rgba(26, 17, 12, 0.96) 100%);
        border-top: 2px solid rgba(255, 210, 123, 0.45);
        box-shadow: 0 -6px 18px rgba(0, 0, 0, 0.35);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        pointer-events: none;
      `;
    } else {
      this.rootEl.style.cssText = `
        position: absolute;
        left: max(14px, env(safe-area-inset-left, 0px));
        right: max(14px, env(safe-area-inset-right, 0px));
        bottom: max(14px, env(safe-area-inset-bottom, 0px));
        z-index: 25;
        box-sizing: border-box;
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 12px;
        pointer-events: none;
      `;
    }
  }

  private applyResponsiveGeometry(): void {
    const viewportW = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
    const isCompactWidth = viewportW <= 520;
    const stickSizePx = isCompactWidth ? 104 : 118;
    const knobSizePx = isCompactWidth ? 42 : 48;

    this.stickZone.style.width = `${stickSizePx}px`;
    this.stickZone.style.height = `${stickSizePx}px`;
    this.stickKnob.style.width = `${knobSizePx}px`;
    this.stickKnob.style.height = `${knobSizePx}px`;

    if (this.isPortraitMode && isCompactWidth) {
      this.btnGrid.style.flex = '1 1 auto';
      this.btnGrid.style.maxWidth = '252px';
      this.btnGrid.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    } else {
      this.btnGrid.style.flex = '0 0 auto';
      this.btnGrid.style.maxWidth = 'none';
      this.btnGrid.style.gridTemplateColumns = 'repeat(2, minmax(92px, auto))';
    }
  }

  private getMaxStickRadius(): number {
    const rect = this.stickZone.getBoundingClientRect();
    const width = rect.width || parseFloat(this.stickZone.style.width) || 108;
    return Math.max(28, Math.min(42, width * 0.34));
  }

  private bindStickEvents(): void {
    this.stickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.stickZone.setPointerCapture?.(e.pointerId);
      const rect = this.stickZone.getBoundingClientRect();
      this.stickOriginX = rect.left + rect.width * 0.5;
      this.stickOriginY = rect.top + rect.height * 0.5;
      this.updateStickFromPointer(e.clientX, e.clientY, this.getMaxStickRadius());
    });

    this.stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      this.updateStickFromPointer(e.clientX, e.clientY, this.getMaxStickRadius());
    });

    const endHandler = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      if (this.stickZone.hasPointerCapture?.(e.pointerId)) {
        this.stickZone.releasePointerCapture(e.pointerId);
      }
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
