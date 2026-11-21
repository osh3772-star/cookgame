// 태블릿/터치 오버레이. 왼쪽 가상 썸스틱 + 오른쪽 액션 버튼 (Card T26, B10.3).
// 포트레이트 모드에서 하단 전용 띠에 도킹, `blur`/`pointercancel` 시 활성 포인터 상태 플러시 (`V11`).
//
// 플로팅 스틱 (2026-11-21): 스틱은 고정 원 안에서만 시작하지 않는다. 왼쪽 히트 영역 어디를
// 터치해도 그 지점에 스틱 베이스가 나타나고(베이스가 슬롯에서 분리돼 화면 좌표로 이동),
// 드래그로 이동, 손을 떼면 베이스가 슬롯으로 돌아가며 입력이 리셋된다. 포트레이트 도킹
// 모드에서는 베이스가 도킹 띠(왼쪽 히트 영역) 안에서만 플로팅한다.
//
// 손가락 조작 품질 (Story 1-6):
// - 모든 터치 버튼 히트 영역 최소 48x48 CSS px (스틱 132px, 가로 화면 112px).
// - 버튼 사이 12px, 스틱과 액션 묶음 사이 최소 16px 간격 (오터치 방지).
// - 액션 묶음은 화면 하단(엄지 도달 범위)에 도킹, env(safe-area-inset-*) 반영.
// - 멀티터치: 스틱은 자기 pointerId 하나만 추적하고, 액션 버튼은 pointerId별로 눌림을 추적해
//   왼손 이동과 오른손 액션이 서로를 취소하지 않는다.
// - 키보드 입력과는 독립 (명령 큐/이동 축만 제공, 키 이벤트를 막지 않음).
//
// 본 모듈 소유자: Hermes/OMH. 앱/Keyboard/Gamepad/다른 HUD는 다른 담당 소유.
import type { DiscreteInputCommand } from './KeyboardInput';

/** Minimum touch target (CSS px) for every action button. */
export const TOUCH_PAD_MIN_BUTTON_PX = 48;
/** Gap between action buttons (CSS px). */
export const TOUCH_PAD_BUTTON_GAP_PX = 12;
/** Gap between the move stick and the action cluster (CSS px). */
export const TOUCH_PAD_STICK_CLUSTER_GAP_PX = 16;

const TOUCH_PAD_STYLE = `
#touch-controls-root {
  position: absolute;
  z-index: 25;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  column-gap: ${TOUCH_PAD_STICK_CLUSTER_GAP_PX}px;
  pointer-events: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
#touch-controls-root.tp-root--landscape {
  left: calc(12px + env(safe-area-inset-left, 0px));
  right: calc(12px + env(safe-area-inset-right, 0px));
  bottom: calc(12px + env(safe-area-inset-bottom, 0px));
}
#touch-controls-root.tp-root--portrait {
  left: 0;
  right: 0;
  bottom: 0;
  align-items: center;
  padding: 12px calc(16px + env(safe-area-inset-right, 0px))
    calc(12px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px));
  background: rgba(15, 23, 42, 0.82);
  border-top: 1px solid rgba(255, 255, 255, 0.16);
}
#touch-controls-root .tp-stick-slot {
  position: relative;
  flex: 0 0 auto;
  width: 132px;
  height: 132px;
}
#touch-controls-root .tp-stick {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.52);
  border: 2px solid rgba(255, 255, 255, 0.28);
  touch-action: none;
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
}
#touch-controls-root .tp-stick--floating {
  position: fixed;
  inset: auto;
  right: auto;
  bottom: auto;
  z-index: 30;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35);
}
#touch-controls-root .tp-stick--active { border-color: rgba(250, 204, 21, 0.8); }
#touch-controls-root .tp-knob {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(248, 250, 252, 0.88);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  pointer-events: none;
  transform: translate(0px, 0px);
}
/* Floating-stick catch area: any touch starting here summons the stick base to the
   touch point. It sits behind the stick and the action cluster (later siblings win),
   and only exists while the pad itself is displayed. */
#touch-controls-root .tp-stick-hit {
  position: absolute;
  pointer-events: auto;
  touch-action: none;
}
#touch-controls-root.tp-root--landscape .tp-stick-hit {
  left: calc(-12px - env(safe-area-inset-left, 0px));
  bottom: calc(-12px - env(safe-area-inset-bottom, 0px));
  width: 48%;
  height: 56vh;
  height: 56dvh;
}
#touch-controls-root.tp-root--portrait .tp-stick-hit {
  left: 0;
  top: 0;
  bottom: 0;
  width: 52%;
}
#touch-controls-root .tp-cluster {
  flex: 0 1 auto;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(${TOUCH_PAD_MIN_BUTTON_PX + 16}px, 1fr));
  gap: ${TOUCH_PAD_BUTTON_GAP_PX}px;
  pointer-events: auto;
  touch-action: none;
}
#touch-controls-root .tp-btn {
  box-sizing: border-box;
  min-width: ${TOUCH_PAD_MIN_BUTTON_PX}px;
  min-height: ${TOUCH_PAD_MIN_BUTTON_PX}px;
  padding: 4px 10px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.15;
  cursor: pointer;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}
#touch-controls-root .tp-btn--wide { grid-column: span 2; font-size: 12px; }
#touch-controls-root .tp-btn--pressed { filter: brightness(1.25); transform: scale(0.96); }
#touch-controls-root .tp-btn:focus-visible { outline: 3px solid #facc15; outline-offset: 2px; }
/* Narrow portrait phones (390 wide): keep the cluster inside the screen. */
@media (max-width: 420px) {
  #touch-controls-root .tp-stick-slot { width: 120px; height: 120px; }
  #touch-controls-root .tp-btn { font-size: 12px; padding: 4px 6px; }
}
/* Landscape phones (e.g. 844x390): stay in the bottom third — smaller stick, 3-column cluster. */
@media (max-height: 460px) {
  #touch-controls-root .tp-stick-slot { width: 112px; height: 112px; }
  #touch-controls-root .tp-knob { width: 46px; height: 46px; }
  #touch-controls-root.tp-root--landscape .tp-cluster {
    grid-template-columns: repeat(3, minmax(${TOUCH_PAD_MIN_BUTTON_PX + 16}px, auto));
  }
}
@media (prefers-reduced-motion: reduce) {
  #touch-controls-root .tp-btn--pressed { transform: none; }
}
`;

export class TouchPadOverlay {
  public readonly rootEl: HTMLDivElement;

  private readonly stickSlot: HTMLDivElement;
  private readonly stickHitArea: HTMLDivElement;
  private readonly stickZone: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private readonly targetBtn: HTMLButtonElement;
  private readonly btnThrow: HTMLButtonElement;
  private readonly btnDash: HTMLButtonElement;
  private readonly btnSwitchChef: HTMLButtonElement;

  /** The one pointer driving the stick; other fingers on the stick are ignored. */
  private activePointerId: number | null = null;
  /** True while the stick base is detached from its slot at a touch point (floating). */
  private stickFloating = false;
  /** pointerId → pressed action button (each finger tracked on its own). */
  private readonly pressedButtons = new Map<number, HTMLButtonElement>();
  private stickOriginX = 0;
  private stickOriginY = 0;
  private stickMaxRadius = 44;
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

  /** Any finger lifting anywhere releases only its own pressed button. */
  private readonly onGlobalPointerEnd = (e: PointerEvent): void => {
    this.releaseButtonPointer(e.pointerId);
  };

  constructor(container: HTMLElement) {
    this.rootEl = document.createElement('div');
    this.rootEl.id = 'touch-controls-root';
    const style = document.createElement('style');
    style.textContent = TOUCH_PAD_STYLE;
    this.rootEl.appendChild(style);
    this.applyContainerStyle();

    // Floating-stick catch area (left region). Appended first so the stick and the
    // action cluster stay on top of it wherever they overlap.
    this.stickHitArea = document.createElement('div');
    this.stickHitArea.className = 'tp-stick-hit';
    this.stickHitArea.setAttribute('aria-hidden', 'true');

    // Left virtual joystick. The slot keeps the flex layout (and the pad's measured
    // height) stable while the stick itself floats to a touch point.
    this.stickSlot = document.createElement('div');
    this.stickSlot.className = 'tp-stick-slot';

    this.stickZone = document.createElement('div');
    this.stickZone.className = 'tp-stick';
    this.stickZone.setAttribute('role', 'application');
    this.stickZone.setAttribute('aria-label', '이동 스틱');

    this.stickKnob = document.createElement('div');
    this.stickKnob.className = 'tp-knob';
    this.stickZone.appendChild(this.stickKnob);
    this.stickSlot.appendChild(this.stickZone);

    // Right action cluster
    const btnGrid = document.createElement('div');
    btnGrid.className = 'tp-cluster';
    btnGrid.setAttribute('role', 'group');
    btnGrid.setAttribute('aria-label', '액션 버튼');

    const makeActionBtn = (label: string, cmd: DiscreteInputCommand, accentHex: string): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.className = 'tp-btn';
      btn.style.background = accentHex;
      btn.addEventListener('pointerdown', (ev) => {
        // preventDefault keeps focus / synthetic click / text selection off the button, so the
        // keyboard keeps driving the game and no duplicate command is produced.
        ev.preventDefault();
        ev.stopPropagation();
        if (this.disposed) return;
        if (btn.disabled) return;
        // A finger already holding this button (e.g. pointer re-sent) does not double-fire.
        if (this.pressedButtons.get(ev.pointerId) === btn) return;
        this.pressedButtons.set(ev.pointerId, btn);
        btn.classList.add('tp-btn--pressed');
        this.commandQueue.push(cmd);
      });
      for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
        btn.addEventListener(type, (ev) => {
          if (this.pressedButtons.get(ev.pointerId) === btn) this.releaseButtonPointer(ev.pointerId);
        });
      }
      return btn;
    };

    const btnPickup = makeActionBtn('집기 / 놓기', 'interact_pickup_putdown', 'rgba(37, 99, 235, 0.86)');
    const btnChop = makeActionBtn('썰기 (Chop)', 'chop', 'rgba(22, 163, 74, 0.86)');
    this.btnThrow = makeActionBtn('던지기 (Throw)', 'throw', 'rgba(217, 119, 6, 0.88)');
    const btnCancel = makeActionBtn('동작 취소', 'cancel_action', 'rgba(185, 28, 28, 0.82)');
    this.targetBtn = makeActionBtn('목표: 조리대', 'toggle_throw_target', 'rgba(51, 65, 85, 0.86)');
    this.targetBtn.classList.add('tp-btn--wide');

    this.btnDash = makeActionBtn('대시', 'dash', 'rgba(120, 120, 120, 0.86)');
    this.btnSwitchChef = makeActionBtn('셰프 전환', 'switch_chef', 'rgba(255, 165, 0, 0.86)');

    // Order: pickup, chop, throw, cancel, target (span 2), dash, switch_chef
    btnGrid.append(btnPickup, btnChop, this.btnThrow, btnCancel, this.targetBtn, this.btnDash, this.btnSwitchChef);
    this.rootEl.append(this.stickHitArea, this.stickSlot, btnGrid);
    container.appendChild(this.rootEl);

    this.bindStickEvents();
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('pointerup', this.onGlobalPointerEnd);
    window.addEventListener('pointercancel', this.onGlobalPointerEnd);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.refreshVisibility();
  }

  public setThrowTargetLabel(mode: 'counter' | 'floor'): void {
    this.targetBtn.textContent = mode === 'counter' ? '투척 목표: 우측 조리대' : '투척 목표: 남쪽 바닥';
  }

  public setThrowAvailability(enabled: boolean, targetModeEnabled = false): void {
    // Throw button: update display and disabled state
    if (enabled) {
      this.btnThrow.style.display = '';
      this.btnThrow.disabled = false;
    } else {
      this.btnThrow.style.display = 'none';
      this.btnThrow.disabled = true;
      // Remove throw command from queue (inactive when disabled)
      this.removeFromQueue('throw');
    }

    // Target button: show/hide based on enabled && targetModeEnabled
    if (enabled && targetModeEnabled) {
      this.targetBtn.style.display = '';
      this.targetBtn.disabled = false;
    } else {
      this.targetBtn.style.display = 'none';
      this.targetBtn.disabled = true;
      // Remove toggle_throw_target command from queue when target mode is disabled
      this.removeFromQueue('toggle_throw_target');
    }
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

  public setPortraitMode(isPortrait: boolean): void {
    this.setPortraitLayout(isPortrait);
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

  /** True while the pad is shown (coarse pointer, portrait or forced). */
  public isShown(): boolean {
    return !this.disposed && this.rootEl.style.display !== 'none';
  }

  /** True while the stick base is floating at a touch point (not parked in its slot). */
  public isStickFloating(): boolean {
    return this.stickFloating;
  }

  /**
   * CSS px the pad occupies from the bottom of its container (plus an 8px breathing gap), so other
   * HUD elements can sit above it. 0 while hidden or before layout.
   */
  public getReservedBottomPx(): number {
    if (!this.isShown()) return 0;
    const parent = this.rootEl.parentElement;
    const rect = this.rootEl.getBoundingClientRect();
    if (!parent || rect.height <= 0) return 0;
    const parentRect = parent.getBoundingClientRect();
    return Math.max(0, Math.round(parentRect.bottom - rect.top + 8));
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
    for (const pointerId of [...this.pressedButtons.keys()]) this.releaseButtonPointer(pointerId);
    this.resetStick();
  }

  public resetStick(): void {
    this.activePointerId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.unfloatStick();
    this.stickKnob.style.transform = 'translate(0px, 0px)';
    this.stickZone.classList.remove('tp-stick--active');
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearAllInput();
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pointerup', this.onGlobalPointerEnd);
    window.removeEventListener('pointercancel', this.onGlobalPointerEnd);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.rootEl.remove();
  }

  private releaseButtonPointer(pointerId: number): void {
    const btn = this.pressedButtons.get(pointerId);
    if (!btn) return;
    this.pressedButtons.delete(pointerId);
    // Another finger may still hold the same button.
    if (![...this.pressedButtons.values()].includes(btn)) btn.classList.remove('tp-btn--pressed');
  }

  private refreshVisibility(): void {
    const isCoarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const shouldShow = isCoarsePointer || this.isPortraitMode || this.forceVisibleOnDesktop;
    this.rootEl.style.display = shouldShow ? 'flex' : 'none';
    if (!shouldShow) this.clearAllInput();
  }

  private applyContainerStyle(): void {
    this.rootEl.classList.toggle('tp-root--portrait', this.isPortraitMode);
    this.rootEl.classList.toggle('tp-root--landscape', !this.isPortraitMode);
  }

  private bindStickEvents(): void {
    this.stickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Multi-touch: a second finger on the stick never steals it from the first.
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
      this.activePointerId = e.pointerId;
      try {
        this.stickZone.setPointerCapture(e.pointerId);
      } catch {
        // Capture can fail for synthetic / already-released pointers; tracking still works.
      }
      const rect = this.stickZone.getBoundingClientRect();
      this.stickOriginX = rect.left + rect.width * 0.5;
      this.stickOriginY = rect.top + rect.height * 0.5;
      // Knob travel scales with the (responsive) stick size.
      this.stickMaxRadius = Math.max(24, rect.width * 0.5 - 22);
      this.stickZone.classList.add('tp-stick--active');
      this.updateStickFromPointer(e.clientX, e.clientY);
    });

    this.stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      this.updateStickFromPointer(e.clientX, e.clientY);
    });

    const endHandler = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      this.resetStick();
    };

    this.stickZone.addEventListener('pointerup', endHandler);
    this.stickZone.addEventListener('pointercancel', endHandler);
    this.stickZone.addEventListener('lostpointercapture', endHandler);

    // Floating stick: a touch anywhere in the left catch area summons the base there.
    this.stickHitArea.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.disposed) return;
      // The stick is single-pointer: a second finger never steals or re-bases it.
      if (this.activePointerId !== null) return;
      this.activePointerId = e.pointerId;
      try {
        this.stickHitArea.setPointerCapture(e.pointerId);
      } catch {
        // Capture can fail for synthetic / already-released pointers; tracking still works.
      }
      this.floatStickTo(e.clientX, e.clientY);
      this.stickZone.classList.add('tp-stick--active');
      this.updateStickFromPointer(e.clientX, e.clientY);
    });

    this.stickHitArea.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId || !this.stickFloating) return;
      e.preventDefault();
      this.updateStickFromPointer(e.clientX, e.clientY);
    });

    const endFloating = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId || !this.stickFloating) return;
      this.resetStick();
    };

    this.stickHitArea.addEventListener('pointerup', endFloating);
    this.stickHitArea.addEventListener('pointercancel', endFloating);
    this.stickHitArea.addEventListener('lostpointercapture', endFloating);
  }

  /**
   * Detaches the stick base from its slot and parks it centred on the touch point.
   * Landscape: the centre is clamped to the viewport so the base never leaves the
   * screen. Portrait: the base floats only inside the dock band's left catch area.
   * Only the visual base is clamped; the input origin stays at the raw touch point,
   * so the stick starts neutral and tracks the finger's delta from where it landed.
   */
  private floatStickTo(clientX: number, clientY: number): void {
    const slotRect = this.stickSlot.getBoundingClientRect();
    const size = slotRect.width > 0 ? slotRect.width : 132;
    const radius = size / 2;
    let cx = clientX;
    let cy = clientY;
    if (this.isPortraitMode) {
      const band = this.rootEl.getBoundingClientRect();
      const hit = this.stickHitArea.getBoundingClientRect();
      if (band.width > 0 && band.height > 0) {
        const minX = band.left + radius;
        const maxX = Math.max(minX, hit.right - radius);
        const minY = band.top + radius;
        const maxY = Math.max(minY, band.bottom - radius);
        cx = Math.min(Math.max(cx, minX), maxX);
        cy = Math.min(Math.max(cy, minY), maxY);
      }
    } else {
      const vw = window.innerWidth || 0;
      const vh = window.innerHeight || 0;
      if (vw > 0) cx = Math.min(Math.max(cx, radius), Math.max(radius, vw - radius));
      if (vh > 0) cy = Math.min(Math.max(cy, radius), Math.max(radius, vh - radius));
    }
    this.stickFloating = true;
    this.stickZone.classList.add('tp-stick--floating');
    this.stickZone.style.width = `${Math.round(size)}px`;
    this.stickZone.style.height = `${Math.round(size)}px`;
    this.stickZone.style.left = `${Math.round(cx - radius)}px`;
    this.stickZone.style.top = `${Math.round(cy - radius)}px`;
    this.stickOriginX = clientX;
    this.stickOriginY = clientY;
    // Knob travel scales with the (responsive) stick size.
    this.stickMaxRadius = Math.max(24, radius - 22);
  }

  /** Returns a floating stick base to its slot and clears the inline float geometry. */
  private unfloatStick(): void {
    if (!this.stickFloating) return;
    this.stickFloating = false;
    this.stickZone.classList.remove('tp-stick--floating');
    this.stickZone.style.width = '';
    this.stickZone.style.height = '';
    this.stickZone.style.left = '';
    this.stickZone.style.top = '';
  }

  private updateStickFromPointer(clientX: number, clientY: number): void {
    const maxRadius = this.stickMaxRadius;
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
