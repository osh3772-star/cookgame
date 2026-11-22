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

/**
 * Scoped styles for the round-end paper.
 *
 * Keep the ribbon, portraits, stars and tabs at their artwork ratios. The paper has a
 * preferred ratio and can grow vertically when its contents need more room.
 */
function buildScopedCss(scope: string): string {
  return `
    ${scope} {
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
      background: radial-gradient(circle at 50% 38%, rgba(72, 38, 14, 0.52), rgba(16, 9, 4, 0.78) 72%);
      pointer-events: auto;
      overflow-y: auto;
      overscroll-behavior: contain;
      font-family: "Pretendard", "Segoe UI", system-ui, -apple-system, sans-serif;
      color: #3b2414;
      -webkit-font-smoothing: antialiased;
    }
    ${scope} *,
    ${scope} *::before,
    ${scope} *::after {
      box-sizing: border-box;
    }
    ${scope} .s16re-shell {
      position: relative;
      width: min(100%, 640px);
      flex: none;
      margin: auto;
      padding-top: clamp(16px, 3.2vw, 26px);
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: clamp(10px, 1.8vh, 16px);
    }
    ${scope} .s16re-paper {
      position: relative;
      width: 100%;
      aspect-ratio: 1469 / 803;
      display: flex;
      flex-direction: column;
      gap: clamp(6px, 1.8vw, 14px);
      padding: clamp(20px, 5.5vw, 42px) 8% clamp(10px, 2.5vw, 24px);
      background-color: #f4ead6;
      background-image: url('/assets/frontend/results-paper.png');
      background-repeat: no-repeat;
      background-size: 109.5984% 121.6687%;
      background-position: 49.6454% 47.7011%;
      filter: drop-shadow(0 18px 34px rgba(24, 12, 4, 0.5));
    }
    ${scope} .s16re-ribbon {
      position: absolute;
      left: 50%;
      top: 0;
      transform: translate(-50%, -46%);
      width: 72%;
      aspect-ratio: 2097 / 180;
      background-image: url('/assets/frontend/loading-title-ribbon.png');
      background-repeat: no-repeat;
      background-size: 103.5765% 402.2222%;
      background-position: 50.6667% 49.8162%;
      filter: drop-shadow(0 6px 10px rgba(16, 40, 48, 0.35));
    }
    ${scope} .s16re-ribbon-title {
      position: absolute;
      left: 10.11%;
      top: 16.11%;
      width: 76.3%;
      height: 57.8%;
      margin: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: clamp(12px, 3.1vw, 21px);
      font-weight: 900;
      letter-spacing: 0.06em;
      line-height: 1;
      color: #ffffff;
      text-shadow: 0 2px 0 rgba(10, 68, 84, 0.55), 0 3px 8px rgba(6, 40, 50, 0.4);
      white-space: nowrap;
    }
    ${scope} .s16re-body {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: clamp(6px, 1.6vh, 14px);
    }
    ${scope} .s16re-rating {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: clamp(4px, 2vw, 14px);
      width: 100%;
    }
    ${scope} .s16re-portrait {
      flex: none;
      width: clamp(28px, 10vw, 64px);
      background-repeat: no-repeat;
      filter: drop-shadow(0 2px 3px rgba(59, 33, 9, 0.32));
    }
    ${scope} .s16re-portrait--blue {
      aspect-ratio: 1201 / 1182;
      background-image: url('/assets/frontend/results-portrait-blue.png');
      background-size: 104.413% 106.091%;
      background-position: 39.623% 54.167%;
    }
    ${scope} .s16re-portrait--red {
      aspect-ratio: 1200 / 1183;
      background-image: url('/assets/frontend/results-portrait-red.png');
      background-size: 104.5% 106.002%;
      background-position: 40.741% 53.521%;
    }
    ${scope} .s16re-stars {
      display: none;
      flex-wrap: wrap;
      min-width: 0;
      align-items: center;
      justify-content: center;
      gap: clamp(4px, 1.2vw, 10px);
      line-height: 0;
    }
    ${scope} .s16re-star {
      flex: none;
      width: clamp(22px, 7.6vw, 54px);
      background-repeat: no-repeat;
    }
    ${scope} .s16re-star--earned {
      aspect-ratio: 786 / 743;
      background-image: url('/assets/frontend/stage-rank-star.png');
      background-size: 163.6132% 164.603%;
      background-position: 50% 49.375%;
      filter: drop-shadow(0 2px 3px rgba(122, 62, 10, 0.4));
    }
    ${scope} .s16re-star--unearned {
      aspect-ratio: 792 / 747;
      background-image: url('/assets/frontend/results-star-unearned.png');
      background-size: 162.3737% 163.7216%;
      background-position: 49.7976% 49.3697%;
    }
    ${scope} .s16re-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: clamp(6px, 1.6vw, 12px);
      width: 100%;
    }
    ${scope} .s16re-stat {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: clamp(2px, 0.6vh, 6px);
      min-width: 0;
      padding: clamp(8px, 1.8vh, 16px) 6px;
      border-radius: 10px;
      background: rgba(255, 252, 243, 0.62);
      border: 1.5px solid rgba(122, 82, 42, 0.34);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 2px 6px rgba(90, 60, 24, 0.1);
    }
    ${scope} .s16re-stat-label {
      font-size: clamp(10px, 1.9vw, 13px);
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #7a4a22;
      text-align: center;
      white-space: nowrap;
    }
    ${scope} .s16re-stat-value {
      font-size: clamp(18px, 3.6vw, 28px);
      font-weight: 900;
      line-height: 1.1;
      color: #3a2109;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 1px 0 rgba(255, 255, 255, 0.55);
    }
    ${scope} .s16re-sum {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 6px 10px;
    }
    ${scope} .s16re-stars-note {
      flex-basis: 100%;
      text-align: center;
      font-size: clamp(10px, 1.9vw, 12px);
      font-weight: 800;
      line-height: 1.3;
      color: #7a4a22;
    }
    ${scope} .s16re-stat-value--good {
      color: #2f6b1f;
    }
    ${scope} .s16re-stat-value--bad {
      color: #a3341c;
    }
    ${scope} .s16re-record {
      display: none;
      align-items: center;
      justify-content: center;
      padding: 3px 14px;
      border-radius: 999px;
      font-size: clamp(11px, 2vw, 14px);
      font-weight: 900;
      line-height: 1.4;
      white-space: nowrap;
      background: rgba(122, 82, 42, 0.14);
      border: 1px solid rgba(122, 82, 42, 0.45);
      color: #6b3f16;
    }
    ${scope} .s16re-record[data-record="new"] {
      background: #ffd24a;
      border: 2px solid #ffffff;
      color: #5a3200;
      box-shadow: 0 2px 8px rgba(122, 62, 10, 0.35);
    }
    ${scope} .s16re-sr {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }
    ${scope} .s16re-test-badge {
      display: none;
      align-items: center;
      justify-content: center;
      padding: 3px 14px;
      border-radius: 999px;
      background: rgba(59, 33, 9, 0.92);
      border: 1px solid rgba(255, 214, 140, 0.55);
      color: #ffe9b8;
      font-size: clamp(10px, 1.9vw, 13px);
      font-weight: 900;
      letter-spacing: 0.06em;
      line-height: 1.4;
      box-shadow: 0 2px 8px rgba(40, 22, 4, 0.35);
      white-space: nowrap;
    }
    ${scope} .s16re-actions {
      display: flex;
      gap: clamp(8px, 1.6vw, 12px);
      width: 100%;
    }
    ${scope} .s16re-btn {
      flex: 1 1 0;
      min-width: 0;
      min-height: 44px;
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
      font-size: clamp(14px, 2.4vw, 18px);
      font-weight: 900;
      letter-spacing: 0.03em;
      line-height: 1;
      text-shadow: 0 2px 0 rgba(22, 58, 81, 0.85), 0 3px 8px rgba(0, 0, 0, 0.35);
      filter: drop-shadow(0 8px 14px rgba(18, 10, 6, 0.4));
      cursor: pointer;
      transition: transform 120ms ease, filter 120ms ease;
    }
    ${scope} .s16re-btn:hover,
    ${scope} .s16re-btn:focus-visible {
      background-image: url('/assets/frontend/ui-tab-focused.png');
      background-size: 105.7964% 167.9814%;
      background-position: 50.4202% 49.8294%;
      filter: drop-shadow(0 10px 18px rgba(116, 56, 18, 0.42));
    }
    ${scope} .s16re-btn:focus-visible {
      outline: 3px solid #ffe6a0;
      outline-offset: 3px;
      border-radius: 10px;
    }
    ${scope} .s16re-btn:active {
      background-image: url('/assets/frontend/ui-tab-pressed.png');
      background-size: 105.5394% 167.5926%;
      background-position: 50.8772% 50%;
      transform: translateY(2px) scale(0.99);
    }
    @media (max-width: 480px) {
      ${scope} .s16re-actions {
        flex-direction: column;
      }
      ${scope} .s16re-ribbon {
        width: 82%;
      }
    }
    @media (max-height: 480px) and (min-width: 481px) {
      ${scope} .s16re-shell {
        width: min(100%, 480px);
      }
      ${scope} .s16re-portrait {
        width: 40px;
      }
      ${scope} .s16re-star {
        width: 34px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      ${scope} .s16re-btn {
        transition: none;
      }
    }
  `;
}

function createStatBox(labelText: string): {
  readonly box: HTMLDivElement;
  readonly valueEl: HTMLDivElement;
} {
  const box = document.createElement('div');
  box.className = 's16re-stat';

  const labelEl = document.createElement('div');
  labelEl.className = 's16re-stat-label';
  labelEl.textContent = labelText;

  const valueEl = document.createElement('div');
  valueEl.className = 's16re-stat-value';
  valueEl.textContent = '0';

  box.append(labelEl, valueEl);
  return { box, valueEl };
}

function createActionButton(text: string, sfx: 'click' | 'confirm' | 'back'): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 's16re-btn';
  button.textContent = text;
  // The host's delegated UI-cue listener reads this instead of guessing from the label.
  button.dataset.sfx = sfx;
  return button;
}

/**
 * Story 1-6 round-end result screen built on the imported results paper, title ribbon and tab assets.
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
    this.backdropEl.style.display = 'none';

    const scopedStyleEl = document.createElement('style');
    scopedStyleEl.textContent = buildScopedCss(`[data-story16-round-end="${scopeKey}"]`);

    this.dialogEl = document.createElement('div');
    this.dialogEl.className = 's16re-shell';
    this.dialogEl.tabIndex = -1;
    this.dialogEl.setAttribute('role', 'dialog');
    this.dialogEl.setAttribute('aria-modal', 'true');
    this.dialogEl.setAttribute('aria-labelledby', titleId);

    const paperEl = document.createElement('div');
    paperEl.className = 's16re-paper';

    const ribbonEl = document.createElement('div');
    ribbonEl.className = 's16re-ribbon';

    const titleEl = document.createElement('h2');
    titleEl.id = titleId;
    titleEl.className = 's16re-ribbon-title';
    titleEl.textContent = '시간 종료';
    ribbonEl.append(titleEl);

    this.testScoreBadgeEl = document.createElement('div');
    this.testScoreBadgeEl.className = 's16re-test-badge';
    this.testScoreBadgeEl.textContent = '개발 점수';
    this.testScoreBadgeEl.hidden = true;
    this.testScoreBadgeEl.style.display = 'none';

    const sumEl = document.createElement('div');
    sumEl.className = 's16re-sum';
    sumEl.append(this.testScoreBadgeEl);

    this.recordBadgeEl = document.createElement('div');
    this.recordBadgeEl.className = 's16re-record';
    this.recordBadgeEl.hidden = true;
    this.recordBadgeEl.style.display = 'none';
    sumEl.append(this.recordBadgeEl);

    // Stars 0~3, always shown (empty slots when the star thresholds are not available).
    this.starsRowEl = document.createElement('div');
    this.starsRowEl.className = 's16re-stars';
    this.starsRowEl.setAttribute('role', 'img');

    const statsGridEl = document.createElement('div');
    statsGridEl.className = 's16re-stats';
    statsGridEl.setAttribute('role', 'group');
    statsGridEl.setAttribute('aria-label', '라운드 결과');

    const scoreStat = createStatBox('점수');
    const deliveredStat = createStatBox('주문 성공');
    const expiredStat = createStatBox('주문 실패');
    this.scoreValueEl = scoreStat.valueEl;
    this.deliveredValueEl = deliveredStat.valueEl;
    this.expiredValueEl = expiredStat.valueEl;
    deliveredStat.valueEl.classList.add('s16re-stat-value--good');
    expiredStat.valueEl.classList.add('s16re-stat-value--bad');
    statsGridEl.append(scoreStat.box, deliveredStat.box, expiredStat.box);

    const ratingEl = document.createElement('div');
    ratingEl.className = 's16re-rating';
    const bluePortrait = document.createElement('span');
    bluePortrait.className = 's16re-portrait s16re-portrait--blue';
    bluePortrait.setAttribute('aria-hidden', 'true');
    const redPortrait = document.createElement('span');
    redPortrait.className = 's16re-portrait s16re-portrait--red';
    redPortrait.setAttribute('aria-hidden', 'true');
    ratingEl.append(bluePortrait, this.starsRowEl, redPortrait);

    const bodyEl = document.createElement('div');
    bodyEl.className = 's16re-body';
    bodyEl.append(ratingEl, statsGridEl);

    paperEl.append(ribbonEl, bodyEl, sumEl);

    const actionsEl = document.createElement('div');
    actionsEl.className = 's16re-actions';

    actionsEl.setAttribute('role', 'group');
    actionsEl.setAttribute('aria-label', '다음 행동');

    this.retryBtn = createActionButton('다시 하기', 'confirm');
    this.nextBtn = createActionButton('다음', 'confirm');
    this.menuBtn = createActionButton('코스 선택', 'back');
    const hasNext = typeof this.callbacks.onNext === 'function';
    this.nextBtn.hidden = !hasNext;
    this.nextBtn.style.display = hasNext ? '' : 'none';
    this.actionButtons = hasNext ? [this.retryBtn, this.nextBtn, this.menuBtn] : [this.retryBtn, this.menuBtn];
    actionsEl.append(this.retryBtn, this.nextBtn, this.menuBtn);

    // Polite announcement of the whole result when the dialog opens.
    this.summaryLiveEl = document.createElement('div');
    this.summaryLiveEl.className = 's16re-sr';
    this.summaryLiveEl.setAttribute('aria-live', 'polite');
    this.summaryLiveEl.setAttribute('role', 'status');

    this.dialogEl.append(paperEl, actionsEl, this.summaryLiveEl);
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
   * Populates round stats and presents the centered result paper, moving focus onto retry.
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
    this.testScoreBadgeEl.style.display = view.isTestScore ? 'inline-flex' : 'none';

    const starsLabel = this.renderStars(view.stars);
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
    } else if (storedBest !== null) {
      recordText = `최고 기록 ${storedBest}점`;
      this.recordBadgeEl.dataset.record = 'best';
    } else {
      delete this.recordBadgeEl.dataset.record;
    }
    this.recordBadgeEl.textContent = recordText;
    this.recordBadgeEl.hidden = recordText === '';
    this.recordBadgeEl.style.display = recordText === '' ? 'none' : 'inline-flex';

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

  /**
   * Renders the 0~3 image-star row (empty slots plus a note when the host has no measured star bands).
   * Returns the spoken label for the summary announcement.
   */
  private renderStars(stars: number | null): string {
    this.starsRowEl.replaceChildren();

    const known = stars !== null && Number.isFinite(stars);
    const earned = known
      ? Math.max(0, Math.min(STORY16_RESULT_STAR_SLOTS, Math.trunc(stars as number)))
      : 0;
    for (let index = 0; index < STORY16_RESULT_STAR_SLOTS; index += 1) {
      const starEl = document.createElement('span');
      starEl.className = index < earned ? 's16re-star s16re-star--earned' : 's16re-star s16re-star--unearned';
      this.starsRowEl.append(starEl);
    }
    if (!known) {
      const note = document.createElement('span');
      note.className = 's16re-stars-note';
      note.textContent = '별 기준 미측정';
      note.setAttribute('aria-hidden', 'true');
      this.starsRowEl.append(note);
    }

    const label = known ? `별 ${earned}개 / ${STORY16_RESULT_STAR_SLOTS}개` : '별 등급 기준 미측정';
    this.starsRowEl.setAttribute('aria-label', label);
    this.starsRowEl.hidden = false;
    this.starsRowEl.style.display = 'flex';
    return label;
  }

  /** Moves focus between retry and map selection while the result paper is visible. */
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

  /** Activates map selection through the existing menu button callback. */
  activateMenu(): void {
    if (this.disposed || !this.visible || this.actionInvoked) return;
    this.menuBtn.click();
  }

  /**
   * Hides the result paper and restores focus to the prior valid non-modal element if still active in DOM.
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
   * Reports whether the round-end result screen is currently visible.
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
