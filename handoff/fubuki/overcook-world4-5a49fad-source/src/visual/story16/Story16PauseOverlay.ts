/**
 * Local single-play pause screen (Story 1-6 and kitchen34). DOM overlay in the existing HUD style.
 * Keyboard reachable: Tab between buttons, Enter/Space activate, P or Escape resume. Key and pointer
 * events are stopped at the backdrop so they never reach the game's window-level input.
 */
export interface Story16PauseCallbacks {
  readonly onResume: () => void;
  readonly onRetry: () => void;
  readonly onCampaignSelect: () => void;
}

export class Story16PauseOverlay {
  private readonly backdropEl: HTMLDivElement;
  private readonly resumeBtn: HTMLButtonElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private readonly buttons: readonly HTMLButtonElement[];
  private readonly fullscreenBtn: HTMLButtonElement | null;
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
        e.preventDefault();
        if (!e.repeat) this.moveSelection(1);
        return;
      case 'ArrowUp':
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
      case 'Tab':
        e.preventDefault();
        if (!e.repeat) this.moveSelection(e.shiftKey ? -1 : 1);
        return;
      case 'Enter':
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
    }
  };

  private readonly onFullscreenChange = (): void => {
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
    this.backdropEl.style.cssText = `
      position: fixed; inset: 0; z-index: 60; display: none;
      align-items: center; justify-content: center;
      background: rgba(2, 6, 23, 0.55);
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    `;

    const card = document.createElement('div');
    card.style.cssText = `
      min-width: 260px; padding: 18px 20px; border-radius: 12px;
      border: 1px solid rgba(148,163,184,0.45); background: rgba(15,23,42,0.95);
      color: #f8fafc; display: flex; flex-direction: column; gap: 10px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    `;
    const title = document.createElement('div');
    title.id = 'story16-pause-title';
    title.textContent = '일시정지';
    title.style.cssText = 'font-size: 20px; font-weight: 900; text-align: center;';
    this.subtitleEl = document.createElement('div');
    this.subtitleEl.style.cssText = 'font-size: 11px; color: #94a3b8; text-align: center;';
    this.statusEl = document.createElement('div');
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.style.cssText = 'min-height: 14px; font-size: 11px; color: #fca5a5; text-align: center;';

    const makeBtn = (text: string, onClick: () => void, bg: string): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = text;
      btn.style.cssText = `
        padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.45);
        background: ${bg}; color: #f8fafc; font-size: 13px; font-weight: 700; cursor: pointer;
        outline: 2px solid transparent; outline-offset: 2px;
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.visible) onClick();
      });
      btn.addEventListener('focus', () => {
        btn.style.outlineColor = '#facc15';
      });
      btn.addEventListener('blur', () => {
        btn.style.outlineColor = 'transparent';
      });
      return btn;
    };
    this.resumeBtn = makeBtn('계속하기 (P)', () => this.cb.onResume(), '#16a34a');
    const retryBtn = makeBtn('다시 하기', () => this.cb.onRetry(), '#1e293b');
    const campaignBtn = makeBtn('캠페인 선택', () => this.cb.onCampaignSelect(), '#1e293b');

    const buttons = [this.resumeBtn, retryBtn, campaignBtn];
    const supportsFullscreen =
      typeof document.documentElement.requestFullscreen === 'function' &&
      typeof document.exitFullscreen === 'function';
    if (supportsFullscreen) {
      const fullscreenButton = makeBtn('전체 화면', () => this.toggleFullscreen(), '#1e293b');
      fullscreenButton.setAttribute('aria-pressed', 'false');
      this.fullscreenBtn = fullscreenButton;
      buttons.push(fullscreenButton);
    } else {
      this.fullscreenBtn = null;
    }
    this.buttons = buttons;
    this.buttons.forEach((button, index) => {
      button.addEventListener('focus', () => {
        this.selectedIndex = index;
      });
    });

    card.append(title, this.subtitleEl, this.statusEl, ...this.buttons);
    this.backdropEl.appendChild(card);
    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdropEl.addEventListener(type, this.stopBubble);
    }
    this.backdropEl.addEventListener('keydown', this.onKeyDown);
    container.appendChild(this.backdropEl);
    if (this.fullscreenBtn) {
      document.addEventListener('fullscreenchange', this.onFullscreenChange);
      this.updateFullscreenButton();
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
    if (this.fullscreenBtn) {
      document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    }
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

  private restoreFocus(): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.backdropEl.contains(active)) {
      active.blur();
    }
    if (this.previousFocus && document.contains(this.previousFocus)) {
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
