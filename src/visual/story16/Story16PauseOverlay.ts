/**
 * Local single-play pause screen (Story 1-6 and kitchen34). DOM overlay in the existing HUD style.
 * Actions: 계속하기 / 조작 안내 (optional `onShowGuide`) / 재시작 / 나가기. Opening focuses 계속하기 only
 * (no focus trap: Tab moves natively); Arrow / Home / End move between the buttons, Enter/Space activate, P or Escape
 * resume. Key and pointer events are stopped at the backdrop so they never reach the game's
 * window-level input. Styles are scoped under `#story16-pause-overlay`.
 */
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
}

const PAUSE_STYLE = `
#story16-pause-overlay {
  position: fixed; left: 0; top: 0; width: 100%;
  height: 100vh; height: 100dvh;
  z-index: 60; display: none; align-items: center; justify-content: center;
  box-sizing: border-box;
  padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px))
    max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
  background: rgba(2, 6, 23, 0.55);
  overflow-y: auto;
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
}
#story16-pause-overlay .s16-pause__card {
  box-sizing: border-box; width: min(320px, 100%); max-height: 100%; overflow-y: auto;
  padding: 18px 20px; border-radius: 12px;
  border: 1px solid rgba(148,163,184,0.45); background: rgba(15,23,42,0.95);
  color: #f8fafc; display: flex; flex-direction: column; gap: 10px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.5);
}
#story16-pause-overlay .s16-pause__title { margin: 0; font-size: 20px; font-weight: 900; text-align: center; }
#story16-pause-overlay .s16-pause__reason { font-size: 11px; color: #94a3b8; text-align: center; }
#story16-pause-overlay .s16-pause__actions { display: flex; flex-direction: column; gap: 8px; }
#story16-pause-overlay .s16-pause__btn {
  min-height: 44px; padding: 8px 10px; border-radius: 8px;
  border: 1px solid rgba(148,163,184,0.45); color: #f8fafc;
  font-size: 14px; font-weight: 700; cursor: pointer;
}
#story16-pause-overlay .s16-pause__btn--resume { background: #16a34a; }
#story16-pause-overlay .s16-pause__btn--retry { background: #1e293b; }
#story16-pause-overlay .s16-pause__btn--guide { background: #1e293b; }
#story16-pause-overlay .s16-pause__btn--sound { background: #1e293b; }
#story16-pause-overlay .s16-pause__btn--fullscreen { background: #1e293b; }
#story16-pause-overlay .s16-pause__btn--exit { background: #3f1d1d; border-color: rgba(252,165,165,0.5); }
#story16-pause-overlay .s16-pause__btn:focus-visible { outline: 3px solid #facc15; outline-offset: 2px; }
#story16-pause-overlay .s16-pause__btn:focus:not(:focus-visible) { outline: none; }
#story16-pause-overlay .s16-pause__btn:hover { filter: brightness(1.08); }
@media (max-height: 460px) {
  #story16-pause-overlay .s16-pause__card { padding: 12px 16px; gap: 8px; }
  #story16-pause-overlay .s16-pause__actions { flex-direction: row; flex-wrap: wrap; }
  #story16-pause-overlay .s16-pause__btn { flex: 1 1 90px; }
}
`;

export class Story16PauseOverlay {
  private readonly backdropEl: HTMLDivElement;
  private readonly resumeBtn: HTMLButtonElement;
  private readonly subtitleEl: HTMLDivElement;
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
        this.cb.onResume();
        return;
      // Tab is left to the browser (initial focus only, no trap).
    }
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

    const style = document.createElement('style');
    style.textContent = PAUSE_STYLE;

    const card = document.createElement('div');
    card.className = 's16-pause__card';
    const title = document.createElement('h2');
    title.id = 'story16-pause-title';
    title.className = 's16-pause__title';
    title.textContent = '일시정지';
    this.subtitleEl = document.createElement('div');
    this.subtitleEl.id = 'story16-pause-reason';
    this.subtitleEl.className = 's16-pause__reason';
    this.subtitleEl.setAttribute('aria-live', 'polite');

    const makeBtn = (text: string, variant: string, onClick: () => void): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = text;
      btn.className = `s16-pause__btn s16-pause__btn--${variant}`;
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
    this.fullscreenBtn =
      onToggleFullscreen && supportsFullscreen
        ? makeBtn('', 'fullscreen', () => onToggleFullscreen())
        : null;
    this.setFullscreenEnabled(false);
    this.buttons = [this.resumeBtn, guideBtn, this.soundBtn, this.fullscreenBtn, retryBtn, exitBtn].filter(
      (b): b is HTMLButtonElement => b !== null
    );
    this.buttons.forEach((button, index) => {
      button.addEventListener('focus', () => {
        this.selectedIndex = index;
      });
    });

    const actions = document.createElement('div');
    actions.className = 's16-pause__actions';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', '일시정지 메뉴');
    actions.append(...this.buttons);

    card.append(title, this.subtitleEl, actions);
    this.backdropEl.append(style, card);
    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdropEl.addEventListener(type, this.stopBubble);
    }
    this.backdropEl.addEventListener('keydown', this.onKeyDown);
    container.appendChild(this.backdropEl);
  }

  /** `reason` is shown under the title (e.g. focus lost). */
  public show(reason: string): void {
    if (this.disposed) return;
    if (!this.visible) {
      const active = document.activeElement;
      this.previousFocus = active instanceof HTMLElement ? active : null;
    }
    this.subtitleEl.textContent = reason;
    this.backdropEl.style.display = 'flex';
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
  }

  public activateSelection(): void {
    if (!this.visible || this.disposed || this.buttons.length === 0) return;
    this.buttons[this.selectedIndex]?.click();
  }

  /** Reflects the host's saved fullscreen preference on the toggle (writes only when it changes). */
  public setFullscreenEnabled(enabled: boolean): void {
    const btn = this.fullscreenBtn;
    if (!btn || this.disposed || this.lastFullscreenEnabled === enabled) return;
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
    this.backdropEl.remove();
  }

  private selectButton(index: number): void {
    if (!this.visible || this.disposed || this.buttons.length === 0) return;
    this.selectedIndex = Math.max(0, Math.min(this.buttons.length - 1, index));
    this.focusSelectedButton();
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
}
