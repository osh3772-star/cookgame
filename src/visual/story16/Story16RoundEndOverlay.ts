export interface Story16RoundEndView {
  readonly score: number;
  readonly deliveredCount: number;
  readonly expiredOrderCount: number;
  readonly isTestScore: boolean;
  readonly stars: number | null;
}

export interface Story16RoundEndCallbacks {
  readonly onRetry: () => void;
  readonly onMenu: () => void;
}

let nextOverlayInstanceId = 1;

function formatSafeNumber(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value)) : '0';
}

function createStatBox(labelText: string): {
  readonly box: HTMLDivElement;
  readonly valueEl: HTMLDivElement;
} {
  const box = document.createElement('div');
  box.style.cssText = `
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 8px;
    border-radius: 10px;
    background: rgba(30, 58, 95, 0.72);
    border: 1px solid #93c5fd;
    min-width: 0;
  `;

  const labelEl = document.createElement('div');
  labelEl.textContent = labelText;
  labelEl.style.cssText = 'font-size: 12px; font-weight: 700; color: #cbd5e1; text-align: center;';

  const valueEl = document.createElement('div');
  valueEl.textContent = '0';
  valueEl.style.cssText =
    'font-size: 22px; font-weight: 900; color: #ffffff; font-variant-numeric: tabular-nums; line-height: 1.15;';

  box.append(labelEl, valueEl);
  return { box, valueEl };
}

function createActionButton(text: string, bgColor: string, borderColor: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.style.cssText = `
    flex: 1 1 130px;
    min-height: 42px;
    padding: 10px 14px;
    border-radius: 10px;
    border: 2px solid ${borderColor};
    background: ${bgColor};
    color: #ffffff;
    font-size: 14px;
    font-weight: 800;
    cursor: pointer;
  `;
  return button;
}

/**
 * Story 1-6 Round-End / Restart Modal Overlay matching Story16HudOverlay styling.
 * Reuses pre-built DOM nodes and scoped modal listeners across show/hide cycles without leaking focus or game input.
 */
export class Story16RoundEndOverlay {
  private readonly backdropEl: HTMLDivElement;
  private readonly dialogEl: HTMLDivElement;
  private readonly testScoreBadgeEl: HTMLDivElement;
  private readonly starsRowEl: HTMLDivElement;
  private readonly scoreValueEl: HTMLDivElement;
  private readonly deliveredValueEl: HTMLDivElement;
  private readonly expiredValueEl: HTMLDivElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly menuBtn: HTMLButtonElement;
  private readonly actionButtons: readonly HTMLButtonElement[];

  private readonly stopBubbleHandler: (event: Event) => void;
  private readonly mouseDownHandler: (event: MouseEvent) => void;
  private readonly keyDownHandler: (event: KeyboardEvent) => void;
  private readonly retryClickHandler: () => void;
  private readonly menuClickHandler: () => void;
  private readonly retryFocusHandler: () => void;
  private readonly menuFocusHandler: () => void;

  private previousFocus: HTMLElement | null = null;
  private selectedIndex = 0;
  private visible = false;
  private actionInvoked = false;
  private disposed = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly callbacks: Story16RoundEndCallbacks,
  ) {
    const scopeKey = `story16-round-end-${nextOverlayInstanceId++}`;
    const titleId = `${scopeKey}-title`;

    this.backdropEl = document.createElement('div');
    this.backdropEl.dataset.story16RoundEnd = scopeKey;
    this.backdropEl.hidden = true;
    this.backdropEl.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 60;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(2, 6, 23, 0.64);
      pointer-events: auto;
      overflow-y: auto;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    `;

    const scopedStyleEl = document.createElement('style');
    scopedStyleEl.textContent = `
      [data-story16-round-end="${scopeKey}"] button:focus-visible {
        outline: 3px solid #facc15;
        outline-offset: 2px;
      }
      [data-story16-round-end="${scopeKey}"] button:hover {
        filter: brightness(1.08);
      }
    `;

    this.dialogEl = document.createElement('div');
    this.dialogEl.tabIndex = -1;
    this.dialogEl.setAttribute('role', 'dialog');
    this.dialogEl.setAttribute('aria-modal', 'true');
    this.dialogEl.setAttribute('aria-labelledby', titleId);
    this.dialogEl.style.cssText = `
      width: min(100%, 420px);
      max-width: calc(100vw - 32px);
      max-height: calc(100dvh - 32px);
      overflow-y: auto;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 14px;
      padding: 20px;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.94);
      border: 3px solid #f97316;
      color: #ffffff;
      box-shadow: 0 20px 44px rgba(0, 0, 0, 0.58);
      text-align: center;
      word-break: keep-all;
    `;

    const headerEl = document.createElement('div');
    headerEl.style.cssText = 'display: flex; flex-direction: column; align-items: center; gap: 6px;';

    const titleEl = document.createElement('h2');
    titleEl.id = titleId;
    titleEl.textContent = '시간 종료';
    titleEl.style.cssText = `
      margin: 0;
      font-size: 28px;
      font-weight: 900;
      letter-spacing: 0.5px;
      color: #ffffff;
      background: #ea580c;
      padding: 6px 20px;
      border-radius: 10px;
      border: 2px solid #ffffff;
    `;

    this.testScoreBadgeEl = document.createElement('div');
    this.testScoreBadgeEl.textContent = '개발 점수';
    this.testScoreBadgeEl.hidden = true;
    this.testScoreBadgeEl.style.cssText = `
      display: none;
      padding: 2px 9px;
      border-radius: 999px;
      border: 1px solid rgba(251, 191, 36, 0.48);
      background: rgba(251, 191, 36, 0.16);
      color: #fbbf24;
      font-size: 11px;
      font-weight: 800;
    `;

    headerEl.append(titleEl, this.testScoreBadgeEl);

    this.starsRowEl = document.createElement('div');
    this.starsRowEl.hidden = true;
    this.starsRowEl.style.cssText =
      'display: none; font-size: 24px; letter-spacing: 4px; color: #facc15; text-align: center;';

    const statsGridEl = document.createElement('div');
    statsGridEl.style.cssText = 'display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;';

    const scoreStat = createStatBox('점수');
    const deliveredStat = createStatBox('배식 수');
    const expiredStat = createStatBox('놓친 주문 수');
    this.scoreValueEl = scoreStat.valueEl;
    this.deliveredValueEl = deliveredStat.valueEl;
    this.expiredValueEl = expiredStat.valueEl;
    statsGridEl.append(scoreStat.box, deliveredStat.box, expiredStat.box);

    const actionsEl = document.createElement('div');
    actionsEl.style.cssText = 'display: flex; flex-wrap: wrap; gap: 10px; margin-top: 2px;';

    this.retryBtn = createActionButton('다시 하기', '#16a34a', '#86efac');
    this.menuBtn = createActionButton('코스 선택', '#1e293b', '#93c5fd');
    this.actionButtons = [this.retryBtn, this.menuBtn];
    actionsEl.append(this.retryBtn, this.menuBtn);

    this.dialogEl.append(headerEl, this.starsRowEl, statsGridEl, actionsEl);
    this.backdropEl.append(scopedStyleEl, this.dialogEl);
    this.container.appendChild(this.backdropEl);

    this.stopBubbleHandler = (event: Event): void => {
      if (this.visible) {
        event.stopPropagation();
      }
    };

    this.mouseDownHandler = (event: MouseEvent): void => {
      if (!this.visible) {
        return;
      }
      event.stopPropagation();
      if (event.target !== this.retryBtn && event.target !== this.menuBtn) {
        event.preventDefault();
      }
    };

    this.keyDownHandler = (event: KeyboardEvent): void => {
      if (this.disposed || !this.visible) {
        return;
      }
      event.stopPropagation();

      if (event.key === 'Tab') {
        event.preventDefault();
        if (event.repeat) return;
        const active = this.backdropEl.ownerDocument.activeElement;
        if (event.shiftKey) {
          const next = active === this.menuBtn ? this.retryBtn : this.menuBtn;
          next.focus({ preventScroll: true });
        } else {
          const next = active === this.retryBtn ? this.menuBtn : this.retryBtn;
          next.focus({ preventScroll: true });
        }
        return;
      }

      const arrowDelta =
        event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : event.key === 'ArrowRight' || event.key === 'ArrowDown'
            ? 1
            : 0;
      if (arrowDelta !== 0) {
        event.preventDefault();
        if (!event.repeat) this.moveSelection(arrowDelta);
        return;
      }

      if (event.key === 'Enter' || event.key === ' ' || event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) this.activateSelection();
      }
    };

    const invokeOnce = (action: () => void): void => {
      if (this.disposed || !this.visible || this.actionInvoked) {
        return;
      }
      this.actionInvoked = true;
      action();
    };

    this.retryClickHandler = (): void => invokeOnce(this.callbacks.onRetry);
    this.menuClickHandler = (): void => invokeOnce(this.callbacks.onMenu);
    this.retryFocusHandler = (): void => {
      this.selectedIndex = 0;
    };
    this.menuFocusHandler = (): void => {
      this.selectedIndex = 1;
    };

    this.backdropEl.addEventListener('keydown', this.keyDownHandler);
    this.backdropEl.addEventListener('keyup', this.stopBubbleHandler);
    this.backdropEl.addEventListener('keypress', this.stopBubbleHandler);
    this.backdropEl.addEventListener('click', this.stopBubbleHandler);
    this.backdropEl.addEventListener('pointerdown', this.stopBubbleHandler);
    this.backdropEl.addEventListener('mousedown', this.mouseDownHandler);
    this.retryBtn.addEventListener('click', this.retryClickHandler);
    this.menuBtn.addEventListener('click', this.menuClickHandler);
    this.retryBtn.addEventListener('focus', this.retryFocusHandler);
    this.menuBtn.addEventListener('focus', this.menuFocusHandler);
  }

  /**
   * Populates round stats and presents the centered modal dialog, moving focus onto retry.
   */
  show(view: Story16RoundEndView): void {
    if (this.disposed) {
      return;
    }

    if (!this.visible) {
      const active = this.backdropEl.ownerDocument.activeElement;
      this.previousFocus =
        active instanceof HTMLElement && !this.backdropEl.contains(active) ? active : null;
    }

    this.actionInvoked = false;
    this.scoreValueEl.textContent = formatSafeNumber(view.score);
    this.deliveredValueEl.textContent = formatSafeNumber(view.deliveredCount);
    this.expiredValueEl.textContent = formatSafeNumber(view.expiredOrderCount);

    this.testScoreBadgeEl.hidden = !view.isTestScore;
    this.testScoreBadgeEl.style.display = view.isTestScore ? 'inline-block' : 'none';

    if (view.stars !== null && Number.isFinite(view.stars)) {
      const earned = Math.max(0, Math.trunc(view.stars));
      const totalSlots = Math.max(3, earned);
      this.starsRowEl.textContent = `${'★'.repeat(earned)}${'☆'.repeat(totalSlots - earned)}`;
      this.starsRowEl.setAttribute('aria-label', `별 등급 ${earned}개`);
      this.starsRowEl.hidden = false;
      this.starsRowEl.style.display = 'block';
    } else {
      this.starsRowEl.textContent = '';
      this.starsRowEl.removeAttribute('aria-label');
      this.starsRowEl.hidden = true;
      this.starsRowEl.style.display = 'none';
    }

    this.visible = true;
    this.backdropEl.hidden = false;
    this.backdropEl.style.display = 'flex';
    this.selectedIndex = 0;
    this.retryBtn.focus({ preventScroll: true });
  }

  /** Moves focus between retry and course selection while the result dialog is visible. */
  moveSelection(delta: number): void {
    if (this.disposed || !this.visible || this.actionInvoked || !Number.isFinite(delta) || delta === 0) {
      return;
    }
    this.selectedIndex = (this.selectedIndex + (delta > 0 ? 1 : -1) + this.actionButtons.length) %
      this.actionButtons.length;
    this.actionButtons[this.selectedIndex].focus({ preventScroll: true });
  }

  /** Activates the currently selected result action through its existing click callback. */
  activateSelection(): void {
    if (this.disposed || !this.visible || this.actionInvoked) return;
    this.actionButtons[this.selectedIndex].click();
  }

  /** Activates course selection through the existing menu button callback. */
  activateMenu(): void {
    if (this.disposed || !this.visible || this.actionInvoked) return;
    this.menuBtn.click();
  }

  /**
   * Hides the modal overlay and restores focus to the prior valid non-modal element if still active in DOM.
   */
  hide(): void {
    if (this.disposed) {
      return;
    }

    const wasVisible = this.visible;
    this.visible = false;
    this.actionInvoked = false;
    this.backdropEl.hidden = true;
    this.backdropEl.style.display = 'none';

    if (wasVisible && this.previousFocus) {
      const target = this.previousFocus;
      this.previousFocus = null;
      if (
        target.isConnected &&
        !this.backdropEl.contains(target) &&
        !target.hasAttribute('disabled') &&
        !target.hidden
      ) {
        target.focus({ preventScroll: true });
      }
    } else {
      this.previousFocus = null;
    }
  }

  /**
   * Reports whether the round-end modal overlay is currently visible.
   */
  isVisible(): boolean {
    return !this.disposed && this.visible;
  }

  /**
   * Removes self-owned listeners and DOM nodes once; subsequent calls and show/hide are no-ops.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.visible = false;
    this.actionInvoked = false;
    this.previousFocus = null;

    this.backdropEl.removeEventListener('keydown', this.keyDownHandler);
    this.backdropEl.removeEventListener('keyup', this.stopBubbleHandler);
    this.backdropEl.removeEventListener('keypress', this.stopBubbleHandler);
    this.backdropEl.removeEventListener('click', this.stopBubbleHandler);
    this.backdropEl.removeEventListener('pointerdown', this.stopBubbleHandler);
    this.backdropEl.removeEventListener('mousedown', this.mouseDownHandler);
    this.retryBtn.removeEventListener('click', this.retryClickHandler);
    this.menuBtn.removeEventListener('click', this.menuClickHandler);
    this.retryBtn.removeEventListener('focus', this.retryFocusHandler);
    this.menuBtn.removeEventListener('focus', this.menuFocusHandler);

    this.backdropEl.remove();
  }
}
