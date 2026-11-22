/**
 * Local single-play pause screen (Story 1-6 and kitchen34). DOM overlay in the imported wood/parchment HUD style.
 * Actions: 계속하기 / 조작 안내 (optional `onShowGuide`) / 소리 (optional `onToggleSound`) / 전체 화면 /
 * 재시작 / 나가기. Opening focuses 계속하기 only (no focus trap: Tab moves natively); Arrow / Home / End move
 * between the buttons, Enter/Space activate, P or Escape resume. Key and pointer events are stopped at the
 * backdrop so they never reach the game's window-level input. Styles are scoped under `#story16-pause-overlay`.
 */
import { createIngredientIconElement } from '../frontend/ingredient-icon-atlas';

export interface Story16PauseCallbacks {
  readonly onResume: () => void;
  readonly onRetry: () => void;
  readonly onCampaignSelect: () => void;
  /** Optional "조작 안내" (controls guide again). Without it the button is not created. */
  readonly onShowGuide?: () => void;
  /**
   * Optional sound on/off toggle (Story 1-6 sound cues). Without it the button is not created.
   * The host owns the state and reports it back through `setSoundMuted`.
   */
  readonly onToggleSound?: () => void;
  /**
   * Optional fullscreen preference toggle. Without it (or where the Fullscreen API is
   * unavailable) the button is not created. The host owns the persisted preference and
   * reports it back through `setFullscreenEnabled`.
   */
  readonly onToggleFullscreen?: () => void;
  /**
   * Optional UI cue sink (`ui.hover` / `ui.click` / `ui.confirm` / `ui.back`). Without it the menu
   * stays silent; the host owns the page audio bus.
   */
  readonly onUiSound?: (cueId: Story16PauseUiCue) => void;
}

const QUICK_MENU_PHASES = [
  { label: '열기구 샐러드', tokens: ['lettuce', 'tomato', 'cucumber', 'knife', 'plate'] },
  { label: '추락 후 초밥', tokens: ['fish', 'shrimp', 'rice', 'nori', 'cucumber', 'pot'] }
] as const;

function buildQuickMenu(): HTMLElement {
  const menu = document.createElement('section');
  menu.className = 's16p-quick-menu';
  menu.setAttribute('aria-label', '1-6 요리 빠른 안내');

  for (const { label, tokens } of QUICK_MENU_PHASES) {
    const phase = document.createElement('div');
    phase.className = 's16p-menu-phase';
    const title = document.createElement('span');
    title.className = 's16p-menu-phase-title';
    title.textContent = label;
    const icons = document.createElement('div');
    icons.className = 's16p-menu-icons';
    for (const token of tokens) {
      const icon = createIngredientIconElement(token, 20, 's16p-menu-sprite');
      if (icon) icons.append(icon);
    }
    phase.append(title, icons);
    menu.append(phase);
  }

  return menu;
}

/** Cues this menu reports itself. Pointer clicks are covered by the host's delegated listener. */
export type Story16PauseUiCue = 'ui.hover' | 'ui.confirm' | 'ui.back';

/**
 * Scoped styles for the pause card.
 *
 * Tab buttons reuse the 4.8:1 `ui-tab-*` source rectangles from the import guide, so the
 * background percentages must stay paired with that aspect ratio.
 */
function buildScopedCss(): string {
  return `
    #story16-pause-overlay {
      position: fixed;
      inset: 0;
      z-index: 60;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      padding:
        max(16px, env(safe-area-inset-top))
        max(16px, env(safe-area-inset-right))
        max(16px, env(safe-area-inset-bottom))
        max(16px, env(safe-area-inset-left));
      background: radial-gradient(circle at 50% 36%, rgba(70, 38, 14, 0.55), rgba(12, 7, 3, 0.8) 72%);
      overflow-y: auto;
      font-family: "Pretendard", "Segoe UI", system-ui, -apple-system, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    #story16-pause-overlay *,
    #story16-pause-overlay *::before,
    #story16-pause-overlay *::after {
      box-sizing: border-box;
    }
    #story16-pause-overlay .s16p-card {
      width: min(100%, 340px);
      max-height: calc(100dvh - 32px);
      max-height: calc(100dvh - max(16px, env(safe-area-inset-top)) - max(16px, env(safe-area-inset-bottom)));
      flex: none;
      margin: auto;
      padding: 10px;
      border-radius: 18px;
      background: linear-gradient(180deg, #8b5628 0%, #6d3f1c 46%, #512e13 100%);
      border: 2px solid #3a1f0e;
      box-shadow:
        0 18px 38px rgba(0, 0, 0, 0.55),
        inset 0 1px 0 rgba(255, 214, 160, 0.3),
        inset 0 -2px 0 rgba(28, 13, 4, 0.55);
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    #story16-pause-overlay .s16p-panel {
      display: flex;
      flex-direction: column;
      gap: clamp(8px, 1.4vh, 12px);
      padding: clamp(14px, 3vh, 20px) clamp(12px, 3vw, 16px);
      border-radius: 11px;
      background: linear-gradient(180deg, #fffaf0 0%, #f6e8cd 62%, #eeddba 100%);
      border: 1px solid rgba(120, 82, 42, 0.42);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 -8px 18px rgba(168, 130, 78, 0.14);
      color: #3b2414;
      text-align: center;
    }
    #story16-pause-overlay .s16p-title {
      font-size: clamp(19px, 3.2vw, 24px);
      font-weight: 900;
      letter-spacing: 0.05em;
      line-height: 1.2;
      color: #4a2a10;
      text-shadow: 0 1px 0 rgba(255, 255, 255, 0.7);
    }
    #story16-pause-overlay .s16p-subtitle {
      font-size: 12px;
      font-weight: 700;
      line-height: 1.35;
      color: #7c5a33;
    }
    #story16-pause-overlay .s16p-actions {
      display: flex;
      flex-direction: column;
      gap: clamp(8px, 1.4vh, 12px);
    }
    #story16-pause-overlay .s16p-status {
      min-height: 14px;
      font-size: 11px;
      font-weight: 800;
      line-height: 1.3;
      color: #a3341c;
    }
    #story16-pause-overlay .s16p-status:empty {
      display: none;
    }
    #story16-pause-overlay .s16p-quick-menu:not([hidden]) {
      display: grid;
      gap: 5px;
      padding: 10px 9%;
      border-radius: 7px;
      background-color: #23392d;
      background-image: url('/assets/frontend/recipe-chalkboard.png');
      background-repeat: no-repeat;
      background-size: 108.3663% 122.8792%;
      background-position: 50.3937% 49.4382%;
      color: #fff7e2;
    }
    #story16-pause-overlay .s16p-menu-phase {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 3px 7px;
      min-height: 20px;
      text-align: left;
    }
    #story16-pause-overlay .s16p-menu-phase-title {
      width: 74px;
      flex: none;
      font-size: 11px;
      font-weight: 800;
      line-height: 1.2;
    }
    #story16-pause-overlay .s16p-menu-icons {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 3px;
    }
    #story16-pause-overlay .s16p-menu-sprite {
      flex: none;
      filter: drop-shadow(0 1px 1px rgba(9, 10, 5, 0.72));
    }
    #story16-pause-overlay .s16p-btn {
      width: 100%;
      aspect-ratio: 4.8 / 1;
      padding: 0;
      border: 0;
      background-color: transparent;
      background-repeat: no-repeat;
      background-image: url('/assets/frontend/ui-tab-default.png');
      background-size: 105.3857% 189.0339%;
      background-position: 50.4505% 49.8534%;
      color: #fff8e6;
      font: inherit;
      font-size: clamp(13px, 2.3vw, 17px);
      font-weight: 900;
      letter-spacing: 0.03em;
      line-height: 1;
      text-shadow: 0 2px 0 rgba(22, 58, 81, 0.85), 0 3px 8px rgba(0, 0, 0, 0.35);
      filter: drop-shadow(0 6px 12px rgba(30, 16, 6, 0.35));
      cursor: pointer;
      transition: transform 120ms ease, filter 120ms ease;
    }
    #story16-pause-overlay .s16p-btn:hover,
    #story16-pause-overlay .s16p-btn:focus-visible {
      background-image: url('/assets/frontend/ui-tab-focused.png');
      background-size: 105.7964% 167.9814%;
      background-position: 50.4202% 49.8294%;
      filter: drop-shadow(0 8px 16px rgba(116, 56, 18, 0.4));
    }
    #story16-pause-overlay .s16p-btn:focus-visible {
      outline: 3px solid #ffe6a0;
      outline-offset: 3px;
      border-radius: 10px;
    }
    #story16-pause-overlay .s16p-btn:active {
      background-image: url('/assets/frontend/ui-tab-pressed.png');
      background-size: 105.5394% 167.5926%;
      background-position: 50.8772% 50%;
      transform: translateY(2px) scale(0.99);
    }
    @media (max-height: 480px) and (orientation: landscape) {
      #story16-pause-overlay .s16p-card {
        width: min(100%, 300px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      #story16-pause-overlay .s16p-btn {
        transition: none;
      }
    }
  `;
}

export class Story16PauseOverlay {
  private readonly backdropEl: HTMLDivElement;
  private readonly cardEl: HTMLDivElement;
  private readonly quickMenuEl: HTMLElement;
  private readonly resumeBtn: HTMLButtonElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private readonly buttons: readonly HTMLButtonElement[];
  /** Sound toggle (null without `onToggleSound`); `aria-pressed="true"` = muted. */
  private readonly soundBtn: HTMLButtonElement | null;
  private lastSoundMuted: boolean | null = null;
  /** Fullscreen toggle (null without `onToggleFullscreen` / API); `aria-pressed="true"` = preference on. */
  private readonly fullscreenBtn: HTMLButtonElement | null;
  private lastFullscreenEnabled: boolean | null = null;
  private visible = false;
  private disposed = false;
  private selectedIndex = 0;
  private previousFocus: HTMLElement | null = null;

  private readonly stopBubble = (e: Event): void => {
    e.stopPropagation();
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (!this.visible || this.disposed) return;
    switch (e.code) {
      case 'ArrowDown':
      case 'ArrowRight':
        e.preventDefault();
        if (!e.repeat) this.moveSelection(1);
        return;
      case 'ArrowUp':
      case 'ArrowLeft':
        e.preventDefault();
        if (!e.repeat) this.moveSelection(-1);
        return;
      case 'Home':
        e.preventDefault();
        if (!e.repeat) this.selectButton(0);
        return;
      case 'End':
        e.preventDefault();
        if (!e.repeat) this.selectButton(this.buttons.length - 1);
        return;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space':
        e.preventDefault();
        if (!e.repeat) this.activateSelection();
        return;
      case 'KeyP':
      case 'Escape':
        if (e.repeat) return;
        e.preventDefault();
        this.cb.onUiSound?.('ui.back');
        this.cb.onResume();
        return;
      // Tab is left to the browser (initial focus only, no trap).
    }
  };

  /** Self-managed fullscreen mode (no `onToggleFullscreen`): keep the label in step with the document. */
  private readonly onFullscreenChange = (): void => {
    if (this.cb.onToggleFullscreen) return;
    this.updateFullscreenButton();
    this.statusEl.textContent = '';
  };

  constructor(
    container: HTMLElement,
    private readonly cb: Story16PauseCallbacks
  ) {
    this.backdropEl = document.createElement('div');
    this.backdropEl.id = 'story16-pause-overlay';
    this.backdropEl.setAttribute('role', 'dialog');
    this.backdropEl.setAttribute('aria-modal', 'true');
    this.backdropEl.setAttribute('aria-labelledby', 'story16-pause-title');
    this.backdropEl.setAttribute('aria-describedby', 'story16-pause-reason');
    this.backdropEl.style.display = 'none';

    const scopedStyleEl = document.createElement('style');
    scopedStyleEl.textContent = buildScopedCss();

    this.cardEl = document.createElement('div');
    this.cardEl.className = 's16p-card';
    this.quickMenuEl = buildQuickMenu();

    const panel = document.createElement('div');
    panel.className = 's16p-panel';

    const title = document.createElement('div');
    title.id = 'story16-pause-title';
    title.className = 's16p-title';
    title.textContent = '일시정지';

    this.subtitleEl = document.createElement('div');
    this.subtitleEl.id = 'story16-pause-reason';
    this.subtitleEl.className = 's16p-subtitle';
    this.subtitleEl.setAttribute('aria-live', 'polite');

    this.statusEl = document.createElement('div');
    this.statusEl.className = 's16p-status';
    this.statusEl.setAttribute('role', 'status');

    const makeBtn = (text: string, variant: string, onClick: () => void): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `s16p-btn s16p-btn--${variant}`;
      btn.textContent = text;
      // The host's delegated UI-cue listener reads this instead of guessing from the label.
      btn.dataset.sfx =
        variant === 'exit'
          ? 'back'
          : variant === 'resume' || variant === 'retry'
            ? 'confirm'
            : 'click';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.visible) onClick();
      });
      return btn;
    };
    this.resumeBtn = makeBtn('계속하기 (P)', 'resume', () => this.cb.onResume());
    const retryBtn = makeBtn('재시작', 'retry', () => this.cb.onRetry());
    const exitBtn = makeBtn('나가기', 'exit', () => this.cb.onCampaignSelect());
    exitBtn.setAttribute('aria-label', '나가기 (코스 선택으로)');

    // Order: 계속하기 → 조작 안내 (only with onShowGuide) → 재시작 → 나가기.
    const onShowGuide = this.cb.onShowGuide;
    const guideBtn = onShowGuide ? makeBtn('조작 안내', 'guide', () => onShowGuide()) : null;
    // Sound toggle (only with onToggleSound): after the guide, before 재시작.
    const onToggleSound = this.cb.onToggleSound;
    this.soundBtn = onToggleSound ? makeBtn('', 'sound', () => onToggleSound()) : null;
    this.setSoundMuted(false);
    // Fullscreen toggle (only with onToggleFullscreen and where the Fullscreen API exists):
    // after the sound toggle, before 재시작. The button flips the host's saved preference;
    // the click itself is the user gesture fullscreen requests require.
    const onToggleFullscreen = this.cb.onToggleFullscreen;
    const supportsFullscreen =
      typeof document.documentElement.requestFullscreen === 'function' &&
      typeof document.exitFullscreen === 'function';
    // Host-managed (onToggleFullscreen) shows the saved preference via setFullscreenEnabled; otherwise
    // the button toggles document fullscreen itself and follows `fullscreenchange`.
    this.fullscreenBtn = supportsFullscreen
      ? makeBtn('', 'fullscreen', () => (onToggleFullscreen ? onToggleFullscreen() : this.toggleFullscreen()))
      : null;
    if (onToggleFullscreen) this.setFullscreenEnabled(false);
    else this.updateFullscreenButton();
    this.buttons = [this.resumeBtn, guideBtn, this.soundBtn, this.fullscreenBtn, retryBtn, exitBtn].filter(
      (b): b is HTMLButtonElement => b !== null
    );
    this.buttons.forEach((button, index) => {
      button.addEventListener('focus', () => {
        this.selectedIndex = index;
      });
    });

    const actions = document.createElement('div');
    actions.className = 's16p-actions';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', '일시정지 메뉴');
    actions.append(...this.buttons);

    panel.append(title, this.subtitleEl, this.statusEl, actions, this.quickMenuEl);
    this.cardEl.appendChild(panel);
    this.backdropEl.append(scopedStyleEl, this.cardEl);
    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdropEl.addEventListener(type, this.stopBubble);
    }
    this.backdropEl.addEventListener('keydown', this.onKeyDown);
    container.appendChild(this.backdropEl);
    if (this.fullscreenBtn && !onToggleFullscreen) {
      document.addEventListener('fullscreenchange', this.onFullscreenChange);
    }
  }

  /** `reason` is shown under the title (e.g. focus lost). */
  public show(reason: string): void {
    if (this.disposed) return;
    if (!this.visible) {
      const active = document.activeElement;
      this.previousFocus = active instanceof HTMLElement ? active : null;
    }
    this.subtitleEl.textContent = reason;
    this.statusEl.textContent = '';
    // The shared pause overlay also opens during kitchen34; that mode hides the Story 1-6 order bar.
    const ordersBar = this.backdropEl.ownerDocument.getElementById('story16-orders-bar');
    this.quickMenuEl.hidden = ordersBar?.style.display === 'none';
    this.backdropEl.style.display = 'flex';
    if (!this.visible) this.cardEl.scrollTop = 0;
    this.visible = true;
    this.selectButton(0);
  }

  public hide(): void {
    if (this.disposed) return;
    this.backdropEl.style.display = 'none';
    this.visible = false;
    this.restoreFocus();
  }

  public moveSelection(delta: number): void {
    if (!this.visible || this.disposed || !Number.isFinite(delta) || this.buttons.length === 0) return;
    const step = Math.trunc(delta);
    if (step === 0) return;
    this.selectedIndex = ((this.selectedIndex + step) % this.buttons.length + this.buttons.length) % this.buttons.length;
    this.focusSelectedButton();
    this.cb.onUiSound?.('ui.hover');
  }

  public activateSelection(): void {
    if (!this.visible || this.disposed || this.buttons.length === 0) return;
    const button = this.buttons[this.selectedIndex];
    if (!button) return;
    // Enter/Space should read as `ui.confirm`, not the pointer `ui.click`. The host's delegated
    // listener runs inside `click()`, so the temporary `data-sfx` is what it sees.
    const declared = button.dataset.sfx;
    button.dataset.sfx = 'confirm';
    try {
      button.click();
    } finally {
      if (declared === undefined) delete button.dataset.sfx;
      else button.dataset.sfx = declared;
    }
  }

  /** Reflects the host's saved fullscreen preference on the toggle (writes only when it changes). */
  public setFullscreenEnabled(enabled: boolean): void {
    const btn = this.fullscreenBtn;
    if (!btn || this.disposed || !this.cb.onToggleFullscreen || this.lastFullscreenEnabled === enabled) return;
    this.lastFullscreenEnabled = enabled;
    btn.textContent = enabled ? '전체 화면 끄기' : '전체 화면 켜기';
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }

  /** Reflects the host's sound state on the toggle (writes only when it changes). */
  public setSoundMuted(muted: boolean): void {
    const btn = this.soundBtn;
    if (!btn || this.disposed || this.lastSoundMuted === muted) return;
    this.lastSoundMuted = muted;
    btn.textContent = muted ? '소리 켜기' : '소리 끄기';
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.visible = false;
    this.backdropEl.style.display = 'none';
    this.restoreFocus();
    this.disposed = true;
    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdropEl.removeEventListener(type, this.stopBubble);
    }
    this.backdropEl.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    this.backdropEl.remove();
  }

  private selectButton(index: number): void {
    if (!this.visible || this.disposed || this.buttons.length === 0) return;
    const next = Math.max(0, Math.min(this.buttons.length - 1, index));
    const changed = next !== this.selectedIndex;
    this.selectedIndex = next;
    this.focusSelectedButton();
    if (changed) this.cb.onUiSound?.('ui.hover');
  }

  private focusSelectedButton(): void {
    this.buttons[this.selectedIndex]?.focus({ preventScroll: true });
  }

  /** Closing hands focus back to the game canvas (`#canvas-stage`), else the element focused before. */
  private restoreFocus(): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.backdropEl.contains(active)) {
      active.blur();
    }
    const stage = document.getElementById('canvas-stage');
    if (stage instanceof HTMLElement && stage.isConnected) {
      stage.focus({ preventScroll: true });
    } else if (this.previousFocus && document.contains(this.previousFocus)) {
      this.previousFocus.focus({ preventScroll: true });
    }
    this.previousFocus = null;
  }

  private toggleFullscreen(): void {
    if (!this.visible || this.disposed || !this.fullscreenBtn) return;
    try {
      const transition = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      void transition.catch(() => {
        if (this.visible && !this.disposed) {
          this.statusEl.textContent = '전체 화면 전환에 실패했습니다.';
        }
      });
    } catch {
      this.statusEl.textContent = '전체 화면 전환에 실패했습니다.';
    }
  }

  private updateFullscreenButton(): void {
    if (!this.fullscreenBtn) return;
    const fullscreen = document.fullscreenElement !== null;
    const label = fullscreen ? '창 모드' : '전체 화면';
    if (this.fullscreenBtn.textContent !== label) {
      this.fullscreenBtn.textContent = label;
    }
    const pressed = fullscreen ? 'true' : 'false';
    if (this.fullscreenBtn.getAttribute('aria-pressed') !== pressed) {
      this.fullscreenBtn.setAttribute('aria-pressed', pressed);
    }
  }
}
