export interface Story16RoundEndView {
  readonly score: number;
  readonly deliveredCount: number;
  readonly expiredOrderCount: number;
  readonly isTestScore: boolean;
  readonly stars: number | null;
  /**
   * Best score stored before this round (null / omitted = no record yet → no badge).
   * With `isNewRecord` the badge reads "신기록", otherwise "최고 기록 N점".
   */
  readonly bestScore?: number | null;
  /** True only when this round's score is strictly above the stored best (ties are not records). */
  readonly isNewRecord?: boolean;
}

export interface Story16RoundEndCallbacks {
  readonly onRetry: () => void;
  readonly onMenu: () => void;
  /** Optional "다음" (next course) action; the button is shown only when this is provided. */
  readonly onNext?: () => void;
}

/** Star slots on the result screen (Overcooked 0~3 stars). */
const STORY16_RESULT_STAR_SLOTS = 3;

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
  button.className = 's16-result__btn';
  button.style.cssText = `
    flex: 1 1 110px;
    min-height: 44px;
    min-width: 44px;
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
  /** "신기록" / "최고 기록 N점" badge; hidden when there is no stored best. */
  private readonly recordBadgeEl: HTMLDivElement;
  private readonly starsRowEl: HTMLDivElement;
  private readonly scoreValueEl: HTMLDivElement;
  private readonly deliveredValueEl: HTMLDivElement;
  private readonly expiredValueEl: HTMLDivElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly menuBtn: HTMLButtonElement;
  /** Shown actions in order (the next button only when `onNext` is provided). */
  private readonly actionButtons: readonly HTMLButtonElement[];
  private readonly summaryLiveEl: HTMLDivElement;

  private readonly stopBubbleHandler: (event: Event) => void;
  private readonly mouseDownHandler: (event: MouseEvent) => void;
  private readonly keyDownHandler: (event: KeyboardEvent) => void;
  private readonly retryClickHandler: () => void;
  private readonly nextClickHandler: () => void;
  private readonly menuClickHandler: () => void;
  private readonly buttonFocusHandlers: readonly (() => void)[];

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
      left: 0;
      top: 0;
      width: 100%;
      height: 100vh;
      height: 100dvh;
      box-sizing: border-box;
      z-index: 60;
      display: none;
      align-items: center;
      justify-content: center;
      padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px))
        max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
      background: rgba(2, 6, 23, 0.64);
      pointer-events: auto;
      overflow-y: auto;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    `;

    const scopedStyleEl = document.createElement('style');
    scopedStyleEl.textContent = `
      [data-story16-round-end="${scopeKey}"] button:focus:not(:focus-visible) {
        outline: none;
      }
      [data-story16-round-end="${scopeKey}"] button:focus-visible {
        outline: 3px solid #facc15;
        outline-offset: 2px;
      }
      [data-story16-round-end="${scopeKey}"] button:hover {
        filter: brightness(1.08);
      }
      [data-story16-round-end="${scopeKey}"] .s16-result__sr {
        position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
        overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
      }
      [data-story16-round-end="${scopeKey}"] .s16-result__star--earned { color: #facc15; }
      [data-story16-round-end="${scopeKey}"] .s16-result__star--empty { color: #475569; }
      [data-story16-round-end="${scopeKey}"] .s16-result__stars-note {
        display: block; font-size: 11px; letter-spacing: 0; color: #94a3b8;
      }
      @media (max-height: 460px) {
        /* Inline dialog styles win otherwise; landscape phones (844x390) need the compact form. */
        [data-story16-round-end="${scopeKey}"] [role="dialog"] { gap: 8px !important; padding: 12px 16px !important; }
        [data-story16-round-end="${scopeKey}"] h2 { font-size: 22px !important; }
      }
    `;

    this.dialogEl = document.createElement('div');
    this.dialogEl.tabIndex = -1;
    this.dialogEl.setAttribute('role', 'dialog');
    this.dialogEl.setAttribute('aria-modal', 'true');
    this.dialogEl.setAttribute('aria-labelledby', titleId);
    this.dialogEl.style.cssText = `
      width: min(100%, 420px);
      max-width: 100%;
      max-height: 100%;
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

    this.recordBadgeEl = document.createElement('div');
    this.recordBadgeEl.className = 's16-result__record';
    this.recordBadgeEl.hidden = true;
    this.recordBadgeEl.style.cssText = `
      display: none;
      padding: 3px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 900;
    `;

    headerEl.append(titleEl, this.testScoreBadgeEl, this.recordBadgeEl);

    // Stars 0~3, always shown (empty slots when the star thresholds are not available).
    this.starsRowEl = document.createElement('div');
    this.starsRowEl.className = 's16-result__stars';
    this.starsRowEl.setAttribute('role', 'img');
    this.starsRowEl.style.cssText =
      'display: block; font-size: 26px; letter-spacing: 4px; text-align: center; line-height: 1.2;';

    const statsGridEl = document.createElement('div');
    statsGridEl.className = 's16-result__stats';
    statsGridEl.setAttribute('role', 'group');
    statsGridEl.setAttribute('aria-label', '라운드 결과');
    statsGridEl.style.cssText = 'display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;';

    const scoreStat = createStatBox('점수');
    const deliveredStat = createStatBox('주문 성공');
    const expiredStat = createStatBox('주문 실패');
    this.scoreValueEl = scoreStat.valueEl;
    this.deliveredValueEl = deliveredStat.valueEl;
    this.expiredValueEl = expiredStat.valueEl;
    deliveredStat.valueEl.style.color = '#86efac';
    expiredStat.valueEl.style.color = '#fca5a5';
    statsGridEl.append(scoreStat.box, deliveredStat.box, expiredStat.box);

    // Polite announcement of the whole result when the dialog opens.
    this.summaryLiveEl = document.createElement('div');
    this.summaryLiveEl.className = 's16-result__sr';
    this.summaryLiveEl.setAttribute('aria-live', 'polite');
    this.summaryLiveEl.setAttribute('role', 'status');

    const actionsEl = document.createElement('div');
    actionsEl.className = 's16-result__actions';
    actionsEl.setAttribute('role', 'group');
    actionsEl.setAttribute('aria-label', '다음 행동');
    actionsEl.style.cssText = 'display: flex; flex-wrap: wrap; gap: 10px; margin-top: 2px;';

    this.retryBtn = createActionButton('다시 하기', '#16a34a', '#86efac');
    this.nextBtn = createActionButton('다음', '#2563eb', '#93c5fd');
    this.menuBtn = createActionButton('코스 선택', '#1e293b', '#93c5fd');
    const hasNext = typeof this.callbacks.onNext === 'function';
    this.nextBtn.hidden = !hasNext;
    this.nextBtn.style.display = hasNext ? '' : 'none';
    this.actionButtons = hasNext ? [this.retryBtn, this.nextBtn, this.menuBtn] : [this.retryBtn, this.menuBtn];
    actionsEl.append(this.retryBtn, this.nextBtn, this.menuBtn);

    this.dialogEl.append(headerEl, this.starsRowEl, statsGridEl, actionsEl, this.summaryLiveEl);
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
      if (!this.actionButtons.includes(event.target as HTMLButtonElement)) {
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
        // Modal result dialog: Tab cycles through its own action buttons only.
        const active = this.backdropEl.ownerDocument.activeElement;
        const count = this.actionButtons.length;
        const current = this.actionButtons.indexOf(active as HTMLButtonElement);
        const from = current >= 0 ? current : event.shiftKey ? 0 : count - 1;
        const nextIndex = (from + (event.shiftKey ? -1 : 1) + count) % count;
        this.actionButtons[nextIndex].focus({ preventScroll: true });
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
    this.nextClickHandler = (): void => {
      const onNext = this.callbacks.onNext;
      if (onNext) invokeOnce(onNext);
    };
    this.menuClickHandler = (): void => invokeOnce(this.callbacks.onMenu);
    this.buttonFocusHandlers = this.actionButtons.map((_, index) => (): void => {
      this.selectedIndex = index;
    });

    this.backdropEl.addEventListener('keydown', this.keyDownHandler);
    this.backdropEl.addEventListener('keyup', this.stopBubbleHandler);
    this.backdropEl.addEventListener('keypress', this.stopBubbleHandler);
    this.backdropEl.addEventListener('click', this.stopBubbleHandler);
    this.backdropEl.addEventListener('pointerdown', this.stopBubbleHandler);
    this.backdropEl.addEventListener('mousedown', this.mouseDownHandler);
    this.retryBtn.addEventListener('click', this.retryClickHandler);
    this.nextBtn.addEventListener('click', this.nextClickHandler);
    this.menuBtn.addEventListener('click', this.menuClickHandler);
    this.actionButtons.forEach((button, index) => {
      button.addEventListener('focus', this.buttonFocusHandlers[index]);
    });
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

    const starsKnown = view.stars !== null && Number.isFinite(view.stars);
    const earned = starsKnown
      ? Math.max(0, Math.min(STORY16_RESULT_STAR_SLOTS, Math.trunc(view.stars as number)))
      : 0;
    this.starsRowEl.replaceChildren();
    for (let i = 0; i < STORY16_RESULT_STAR_SLOTS; i += 1) {
      const star = document.createElement('span');
      const isEarned = i < earned;
      star.className = isEarned ? 's16-result__star s16-result__star--earned' : 's16-result__star s16-result__star--empty';
      star.textContent = isEarned ? '★' : '☆';
      star.setAttribute('aria-hidden', 'true');
      this.starsRowEl.appendChild(star);
    }
    if (!starsKnown) {
      const note = document.createElement('span');
      note.className = 's16-result__stars-note';
      note.textContent = '별 기준 미측정';
      note.setAttribute('aria-hidden', 'true');
      this.starsRowEl.appendChild(note);
    }
    const starsLabel = starsKnown
      ? `별 ${earned}개 / ${STORY16_RESULT_STAR_SLOTS}개`
      : '별 등급 기준 미측정';
    this.starsRowEl.setAttribute('aria-label', starsLabel);
    this.starsRowEl.hidden = false;
    this.starsRowEl.style.display = 'block';
    // Record badge: "신기록" (strictly above the stored best) or "최고 기록 N점"; hidden without a
    // stored best (never shows a 0-point record).
    const storedBest =
      typeof view.bestScore === 'number' && Number.isFinite(view.bestScore) && view.bestScore > 0
        ? Math.round(view.bestScore)
        : null;
    let recordText = '';
    if (view.isNewRecord === true) {
      recordText = storedBest !== null ? `★ 신기록! (이전 최고 ${storedBest}점)` : '★ 신기록!';
      this.recordBadgeEl.dataset.record = 'new';
      this.recordBadgeEl.style.background = '#facc15';
      this.recordBadgeEl.style.color = '#713f12';
      this.recordBadgeEl.style.border = '2px solid #ffffff';
    } else if (storedBest !== null) {
      recordText = `최고 기록 ${storedBest}점`;
      this.recordBadgeEl.dataset.record = 'best';
      this.recordBadgeEl.style.background = 'rgba(147, 197, 253, 0.16)';
      this.recordBadgeEl.style.color = '#bfdbfe';
      this.recordBadgeEl.style.border = '1px solid rgba(147, 197, 253, 0.5)';
    } else {
      delete this.recordBadgeEl.dataset.record;
    }
    this.recordBadgeEl.textContent = recordText;
    this.recordBadgeEl.hidden = recordText === '';
    this.recordBadgeEl.style.display = recordText === '' ? 'none' : 'inline-block';

    this.summaryLiveEl.textContent =
      `라운드 결과: 점수 ${formatSafeNumber(view.score)}, ${starsLabel}, ` +
      `주문 성공 ${formatSafeNumber(view.deliveredCount)}건, 주문 실패 ${formatSafeNumber(view.expiredOrderCount)}건` +
      (recordText ? `, ${recordText.replace('★ ', '')}` : '');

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
    // Cleared so the next show() announces its summary even if the numbers are identical.
    this.summaryLiveEl.textContent = '';

    if (!wasVisible) {
      this.previousFocus = null;
      return;
    }
    // Closing hands focus back to the game canvas (`#canvas-stage`), else the element focused before.
    const target = this.previousFocus;
    this.previousFocus = null;
    const doc = this.backdropEl.ownerDocument;
    const stage = doc.getElementById('canvas-stage');
    if (stage instanceof HTMLElement && stage.isConnected) {
      stage.focus({ preventScroll: true });
      return;
    }
    if (
      target &&
      target.isConnected &&
      !this.backdropEl.contains(target) &&
      !target.hasAttribute('disabled') &&
      !target.hidden
    ) {
      target.focus({ preventScroll: true });
    } else {
      const active = doc.activeElement;
      if (active instanceof HTMLElement && this.backdropEl.contains(active)) active.blur();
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
    this.nextBtn.removeEventListener('click', this.nextClickHandler);
    this.menuBtn.removeEventListener('click', this.menuClickHandler);
    this.actionButtons.forEach((button, index) => {
      button.removeEventListener('focus', this.buttonFocusHandlers[index]);
    });

    this.backdropEl.remove();
  }
}
