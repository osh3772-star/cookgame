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
  private visible = false;
  private disposed = false;

  private readonly stopBubble = (e: Event): void => {
    e.stopPropagation();
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      this.cb.onResume();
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

    const makeBtn = (text: string, onClick: () => void, bg: string): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = text;
      btn.style.cssText = `
        padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.45);
        background: ${bg}; color: #f8fafc; font-size: 13px; font-weight: 700; cursor: pointer;
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.visible) onClick();
      });
      return btn;
    };
    this.resumeBtn = makeBtn('계속하기 (P)', () => this.cb.onResume(), '#16a34a');
    const retryBtn = makeBtn('다시 하기', () => this.cb.onRetry(), '#1e293b');
    const campaignBtn = makeBtn('캠페인 선택', () => this.cb.onCampaignSelect(), '#1e293b');

    card.append(title, this.subtitleEl, this.resumeBtn, retryBtn, campaignBtn);
    this.backdropEl.appendChild(card);
    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdropEl.addEventListener(type, this.stopBubble);
    }
    this.backdropEl.addEventListener('keydown', this.onKeyDown);
    container.appendChild(this.backdropEl);
  }

  /** `reason` is shown under the title (e.g. focus lost). */
  public show(reason: string): void {
    if (this.disposed) return;
    this.subtitleEl.textContent = reason;
    this.backdropEl.style.display = 'flex';
    this.visible = true;
    this.resumeBtn.focus({ preventScroll: true });
  }

  public hide(): void {
    if (this.disposed) return;
    this.backdropEl.style.display = 'none';
    this.visible = false;
    this.resumeBtn.blur();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.visible = false;
    for (const type of ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'] as const) {
      this.backdropEl.removeEventListener(type, this.stopBubble);
    }
    this.backdropEl.removeEventListener('keydown', this.onKeyDown);
    this.backdropEl.remove();
  }
}
