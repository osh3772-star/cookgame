// 캠페인 주방 라운드 HUD. Story 1-6 HUD와 같은 반입 에셋 v1 투명 PNG(주문 티켓, 점수판·동전, 타이머판·모래시계,
// READY 판, UI 탭 버튼, 레시피 칠판)를 가시 사각형 기준 CSS로 씌운다. 레이아웃은 kitchen-campaign-hud.css.
import './kitchen-campaign-hud.css';
import type { KitchenCampaignRoundSnapshot } from './KitchenCampaignRound';
import type { Order } from '../kitchen/kitchen-core';
import { getKitchenRecipeTicketGuide, type RecipeTicketGuide } from './KitchenRecipeTicketGuide';
import { createIngredientIconElement } from '../frontend/ingredient-icon-atlas';

/** Transparent Overcooked! 2 sprite sizes (CSS scales them down on narrow screens). */
const TICKET_SPRITE_PX = 26;
const TICKET_TOOL_SPRITE_PX = 18;
const RECIPE_SPRITE_PX = 28;
/** Station sprites shown in a ticket head (more would crowd the 112 px ticket). */
const TICKET_MAX_TOOLS = 3;

const FONT_FAMILY = '"Pretendard", "Malgun Gothic", "Segoe UI", system-ui, -apple-system, sans-serif';

const TICKET_TOOL_STEP_ICONS: Readonly<Record<string, { readonly src: string; readonly label: string }>> = {
  oven: { src: '/assets/frontend/hud/oc2-hud-order-oven-step-icon-v01.png', label: '오븐' },
  pot: { src: '/assets/frontend/hud/oc2-hud-order-pot-step-icon-v01.png', label: '냄비' },
  pan: { src: '/assets/frontend/hud/oc2-hud-order-skillet-step-icon-v01.png', label: '프라이팬' }
};

function hasDebugHudFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('debug') === '1' || params.get('fubuki') === '1';
  } catch {
    return false;
  }
}

function isHordeRound(levelId: string | null | undefined): boolean {
  if (!levelId) return false;
  return /horde/i.test(levelId);
}

interface OrderCardElements {
  readonly root: HTMLDivElement;
  /** Content safe rect of the ticket paper; its top border shows the order's urgency. */
  readonly safe: HTMLDivElement;
  readonly head: HTMLDivElement;
  /** Order number text inside the head (the head also holds the station sprites). */
  readonly headNumber: HTMLSpanElement;
  /** Station sprites the recipe needs (board / pot / pan / steamer / mixer / oven). */
  readonly toolsEl: HTMLSpanElement;
  readonly title: HTMLDivElement;
  readonly ingredientsEl: HTMLDivElement;
  readonly guideButton: HTMLButtonElement;
  /** Chalkboard frame around the guide panel; shown and hidden together with it. */
  readonly guideFrame: HTMLDivElement;
  readonly guidePanel: HTMLDivElement;
  readonly orderId: string;
  readonly timeFill: HTMLDivElement;
  recipeId: string | null;
  progressWidth: string;
  urgencyColor: string;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

export class KitchenCampaignHud {
  private readonly root: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly badgeEl: HTMLDivElement;
  private readonly orderContainer: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly scoreValueEl: HTMLSpanElement;
  private readonly scoreMetaEl: HTMLDivElement;
  private readonly scoreSparkEl: HTMLImageElement;
  private readonly fireWarnEl: HTMLImageElement;
  private readonly hordeHudEl: HTMLDivElement;
  private readonly hordeWaveTextEl: HTMLSpanElement;
  private readonly hordeHealthFillEl: HTMLDivElement;
  private readonly timerEl: HTMLDivElement;
  private readonly timerTextEl: HTMLSpanElement;
  private readonly prepTextEl: HTMLDivElement;
  private readonly progressBarEl: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private readonly readyCard: HTMLDivElement;
  private readonly readyTitleEl: HTMLDivElement;
  private readonly readyNoteEl: HTMLDivElement;
  private readonly startBtn: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;

  private readonly orderCards = new Map<string, OrderCardElements>();
  private readonly emptyOrdersEl: HTMLDivElement;
  private readonly extraCountEl: HTMLDivElement;
  /** Bottom margin (CSS px) lifting the bottom cards above the touch pad; 14 = desktop. */
  private touchSafeBottomPx = 14;
  private currentOrderLevelId: string | null = null;
  private openGuideOrderId: string | null = null;
  private nextRecipeGuidePanelId = 0;
  private lastVisibleOrderSignature = '';
  private lastProgressWidth = '';
  private lastProgressColor = '';
  private lastTimerState: 'normal' | 'warn' | 'critical' = 'normal';
  private lastScore = 0;
  private sparkUntilMs = 0;

  constructor(container: HTMLElement, callbacks: { onStart: () => void; onPause: () => void }) {
    this.root = document.createElement('div');
    this.root.dataset.hud = 'kitchenCampaignHud';
    // Kept inline so the overlay never blocks the canvas even before the stylesheet applies.
    this.root.style.cssText =
      'position: fixed; inset: 0; pointer-events: none; z-index: 40; font-family: ' +
      FONT_FAMILY + ';';

    // Top-center title
    this.titleEl = el('div', 'kch-title');
    this.titleEl.id = 'kitchen-campaign-title';
    this.root.appendChild(this.titleEl);

    // Badge (development timing source)
    this.badgeEl = el('div', 'kch-badge');
    this.badgeEl.id = 'kitchen-campaign-badge';
    this.root.appendChild(this.badgeEl);

    // Order tickets (top-left)
    this.orderContainer = el('div', 'kch-orders');
    this.orderContainer.id = 'kitchen-campaign-orders';
    this.root.appendChild(this.orderContainer);

    this.emptyOrdersEl = el('div', 'kch-orders-chip');
    this.emptyOrdersEl.textContent = '주문 대기';

    this.extraCountEl = el('div', 'kch-orders-chip');

    // Ready card (center): READY plaque with the round title, then the note and start button.
    this.readyCard = el('div', 'kch-ready');
    this.readyCard.id = 'kitchen-campaign-ready';
    this.readyCard.style.display = 'none';
    this.root.appendChild(this.readyCard);

    const readyPlaque = el('div', 'kch-ready-plaque');
    const readySafe = el('div', 'kch-ready-plaque__safe');
    this.readyTitleEl = el('div', 'kch-ready-title');
    readySafe.appendChild(this.readyTitleEl);
    readyPlaque.appendChild(readySafe);
    this.readyCard.appendChild(readyPlaque);

    const readySub = el('div', 'kch-ready-sub');
    this.readyNoteEl = el('div', 'kch-ready-note');
    this.readyNoteEl.textContent = 'Enter / Start 또는 시작 버튼';
    readySub.appendChild(this.readyNoteEl);

    // The start action belongs to the ready card and is hidden outside READY.
    this.startBtn = el('button', 'kch-ui-tab kch-start');
    this.startBtn.id = 'kitchen-campaign-start';
    this.startBtn.type = 'button';
    this.startBtn.textContent = '시작';
    this.startBtn.addEventListener('click', callbacks.onStart);
    readySub.appendChild(this.startBtn);
    this.readyCard.appendChild(readySub);

    // Pause button (top-right)
    this.pauseBtn = el('button', 'kch-ui-tab kch-pause');
    this.pauseBtn.id = 'kitchen-campaign-pause';
    this.pauseBtn.type = 'button';
    this.pauseBtn.textContent = '일시정지';
    this.pauseBtn.addEventListener('click', callbacks.onPause);
    this.root.appendChild(this.pauseBtn);

    // Score card (bottom-left): coin over the panel's left edge, number in the safe rect.
    this.scoreEl = el('div', 'kch-score-card');
    this.scoreEl.id = 'kitchen-campaign-score';
    this.scoreEl.setAttribute('aria-label', '점수');
    this.scoreMetaEl = el('div', 'kch-meta');
    this.scoreMetaEl.textContent = '개발 점수';
    this.scoreMetaEl.style.display = 'none';
    const scorePlaque = el('div', 'kch-score-plaque');
    const scoreCoin = el('div', 'kch-score-coin');
    scoreCoin.setAttribute('aria-hidden', 'true');
    const scoreSafe = el('div', 'kch-score-safe');
    this.scoreValueEl = el('span', 'kch-score-value');
    scoreSafe.appendChild(this.scoreValueEl);
    this.scoreSparkEl = document.createElement('img');
    this.scoreSparkEl.className = 'kch-score-spark';
    this.scoreSparkEl.src = '/assets/frontend/hud/oc2-hud-score-spark-v01.png';
    this.scoreSparkEl.alt = '';
    this.scoreSparkEl.style.display = 'none';
    scorePlaque.append(scoreCoin, scoreSafe, this.scoreSparkEl);
    this.scoreEl.append(this.scoreMetaEl, scorePlaque);
    this.root.appendChild(this.scoreEl);

    this.fireWarnEl = document.createElement('img');
    this.fireWarnEl.className = 'kch-fire-warning';
    this.fireWarnEl.src = '/assets/frontend/hud/oc2-hud-station-fire-warning-tile-v01.png';
    this.fireWarnEl.alt = '화재 경고';
    this.fireWarnEl.style.display = 'none';
    this.root.appendChild(this.fireWarnEl);

    this.hordeHudEl = el('div', 'kch-horde-hud');
    this.hordeHudEl.style.display = 'none';
    const hordeWavePlaque = el('div', 'kch-horde-wave');
    const hordeWaveImg = document.createElement('img');
    hordeWaveImg.src = '/assets/frontend/horde/oc2-ui-horde-wave-toast-badge-v01.png';
    hordeWaveImg.alt = '';
    hordeWaveImg.className = 'kch-horde-wave__bg';
    this.hordeWaveTextEl = el('span', 'kch-horde-wave__text');
    this.hordeWaveTextEl.textContent = '공세 방어 중';
    hordeWavePlaque.append(hordeWaveImg, this.hordeWaveTextEl);

    const hordeHpPlaque = el('div', 'kch-horde-health');
    const hordeHpTower = document.createElement('img');
    hordeHpTower.src = '/assets/frontend/horde/oc2-ui-horde-fortress-health-tower-v01.png';
    hordeHpTower.alt = '주방 방어 내구도';
    hordeHpTower.className = 'kch-horde-health__tower';
    const hordeHpTrack = el('div', 'kch-horde-health__track');
    this.hordeHealthFillEl = el('div', 'kch-horde-health__fill');
    hordeHpTrack.appendChild(this.hordeHealthFillEl);
    hordeHpPlaque.append(hordeHpTower, hordeHpTrack);
    this.hordeHudEl.append(hordeWavePlaque, hordeHpPlaque);
    this.root.appendChild(this.hordeHudEl);

    // Timer card (bottom-right): hourglass over the panel's right edge, time + real progress inside.
    this.timerEl = el('div', 'kch-timer-card');
    this.timerEl.id = 'kitchen-campaign-timer';
    this.timerEl.setAttribute('aria-label', '남은 시간');
    this.prepTextEl = el('div', 'kch-meta');
    this.prepTextEl.textContent = '첫 배식까지 준비 시간';
    this.prepTextEl.style.display = 'none';
    const timerPlaque = el('div', 'kch-timer-plaque');
    const hourglass = el('div', 'kch-timer-hourglass');
    hourglass.setAttribute('aria-hidden', 'true');
    const timerSafe = el('div', 'kch-timer-safe');
    this.timerTextEl = el('span', 'kch-timer-value');
    // Progress bar: filled from remaining / duration only; hidden until that ratio exists.
    const progressTrack = el('div', 'kch-timer-track');
    progressTrack.setAttribute('aria-hidden', 'true');
    this.progressBarEl = el('div', 'kch-timer-fill');
    this.progressBarEl.style.width = '0%';
    progressTrack.appendChild(this.progressBarEl);
    timerSafe.append(this.timerTextEl, progressTrack);
    timerPlaque.append(timerSafe, hourglass);
    this.timerEl.append(this.prepTextEl, timerPlaque);
    this.root.appendChild(this.timerEl);

    // Status line
    this.statusEl = el('div', 'kch-status');
    this.statusEl.id = 'kitchen-campaign-status';
    this.root.appendChild(this.statusEl);

    container.appendChild(this.root);
  }

  /**
   * Lifts the bottom-anchored cards (score / timer / status) above the touch pad, mirroring
   * Story16HudOverlay.setTouchSafeBottomMargin. The host passes the pad's measured height.
   * Without this the campaign HUD cards stayed at bottom:14px underneath the pad band,
   * so on mobile they overlapped the touch controls (2026-11-21 fix).
   */
  public setTouchSafeBottomMargin(bottomPx: number): void {
    this.touchSafeBottomPx = Math.max(14, Math.round(bottomPx));
    const px = `calc(${this.touchSafeBottomPx}px + env(safe-area-inset-bottom, 0px))`;
    this.scoreEl.style.bottom = px;
    this.timerEl.style.bottom = px;
    // Touch mode lifts the status bar above the bottom cards + pad; on desktop keep CSS
    // positioning (`bottom: 18px` between the plaques on wide screens) so it never collides
    // with the nearest-station context prompt (`bottom: 98px`).
    if (this.touchSafeBottomPx > 14) {
      this.statusEl.style.bottom = `calc(${this.touchSafeBottomPx + 72}px + env(safe-area-inset-bottom, 0px))`;
    } else {
      this.statusEl.style.bottom = '';
    }
  }

  public render(round: KitchenCampaignRoundSnapshot | null, orders: readonly Order[], actionMessage: string): void {
    if (!round) {
      this.root.style.display = 'none';
      this.readyCard.style.display = 'none';
      this.startBtn.style.display = 'none';
      this.pauseBtn.style.display = 'none';
      this.scoreEl.style.display = 'none';
      this.timerEl.style.display = 'none';
      if (this.lastTimerState !== 'normal') {
        this.timerEl.dataset.timerState = 'normal';
        this.lastTimerState = 'normal';
      }
      this.prepTextEl.style.display = 'none';
      this.statusEl.style.display = 'none';
      this.badgeEl.style.display = 'none';
      this.fireWarnEl.style.display = 'none';
      this.hordeHudEl.style.display = 'none';
      this.clearOrderCards();
      this.currentOrderLevelId = null;
      return;
    }

    const debugHud = hasDebugHudFlag();
    this.root.style.display = 'block';
    // '' falls back to the stylesheet's flex column layout.
    this.scoreEl.style.display = '';
    this.timerEl.style.display = '';
    this.statusEl.style.display = 'block';

    if (this.titleEl.textContent !== round.title) {
      this.titleEl.textContent = round.title;
    }

    if (this.currentOrderLevelId !== round.levelId) {
      this.clearOrderCards();
      this.currentOrderLevelId = round.levelId;
      this.lastScore = round.score;
    }

    if (debugHud && round.timingSource === 'development') {
      if (this.badgeEl.style.display !== 'block') {
        this.badgeEl.style.display = 'block';
      }
      if (this.badgeEl.textContent !== '임시 제한시간') {
        this.badgeEl.textContent = '임시 제한시간';
      }
    } else if (this.badgeEl.style.display !== 'none') {
      this.badgeEl.style.display = 'none';
    }

    this.updateOrders(orders);

    const nowMs = Date.now();
    if (round.score > this.lastScore) {
      this.sparkUntilMs = nowMs + 650;
    }
    this.lastScore = round.score;
    this.scoreSparkEl.style.display = nowMs < this.sparkUntilMs ? 'block' : 'none';

    const scoreText = String(round.score);
    if (this.scoreValueEl.textContent !== scoreText) {
      this.scoreValueEl.textContent = scoreText;
    }
    const scoreMetaDisplay = debugHud && round.isTestScore ? 'block' : 'none';
    if (this.scoreMetaEl.style.display !== scoreMetaDisplay) {
      this.scoreMetaEl.style.display = scoreMetaDisplay;
    }
    const scoreLabel = `점수 ${round.score}${debugHud && round.isTestScore ? ' (개발 점수)' : ''}`;
    if (this.scoreEl.getAttribute('aria-label') !== scoreLabel) {
      this.scoreEl.setAttribute('aria-label', scoreLabel);
    }

    const hasFireWarning = /화재|불이|연기|과열|불길/u.test(actionMessage);
    this.fireWarnEl.style.display = hasFireWarning ? 'block' : 'none';

    const hordeActive = isHordeRound(round.levelId) || isHordeRound(round.title);
    this.hordeHudEl.style.display = hordeActive ? 'flex' : 'none';
    if (hordeActive) {
      this.hordeWaveTextEl.textContent = `생존 방어 · ${round.formattedTime}`;
      const progressRatio = this.computeProgress(round.remainingSeconds, round.durationSeconds);
      this.hordeHealthFillEl.style.width = `${Math.max(12, Math.round((progressRatio ?? 1) * 100))}%`;
    }

    if (this.timerTextEl.textContent !== round.formattedTime) {
      this.timerTextEl.textContent = round.formattedTime;
    }
    this.prepTextEl.style.display =
      round.phase === 'PLAYING' && round.isPreparing === true ? 'block' : 'none';

    const isPlayingActive = round.phase === 'PLAYING' && round.isPreparing !== true;
    const rem = round.remainingSeconds;
    const timerState: 'normal' | 'warn' | 'critical' =
      !isPlayingActive || rem === null || !Number.isFinite(rem)
        ? 'normal'
        : rem <= 10
          ? 'critical'
          : rem <= 30
            ? 'warn'
            : 'normal';
    if (timerState !== this.lastTimerState) {
      this.timerEl.dataset.timerState = timerState;
      this.lastTimerState = timerState;
    }

    const ratio = this.computeProgress(round.remainingSeconds, round.durationSeconds);
    if (ratio !== null) {
      const progress = Math.max(0, Math.min(1, ratio));
      const width = `${progress * 100}%`;
      const color =
        timerState !== 'normal' ? '#ef4444' : progress <= 0.25 ? '#eab308' : '#22c55e';
      if (this.lastProgressWidth !== width) {
        this.progressBarEl.style.width = width;
        this.lastProgressWidth = width;
      }
      if (this.lastProgressColor !== color) {
        this.progressBarEl.style.background = color;
        this.lastProgressColor = color;
      }
    }

    if (this.statusEl.textContent !== actionMessage) {
      this.statusEl.textContent = actionMessage;
    }

    const isReady = round.phase === 'READY';
    if (isReady) {
      const readyTitle = round.title || '준비!';
      if (this.readyTitleEl.textContent !== readyTitle) {
        this.readyTitleEl.textContent = readyTitle;
      }
    }

    this.readyCard.style.display = isReady ? 'flex' : 'none';
    this.startBtn.style.display = isReady ? 'inline-flex' : 'none';
    this.pauseBtn.style.display = round.phase === 'PLAYING' ? 'inline-flex' : 'none';
  }

  private updateOrders(orders: readonly Order[]): void {
    const maxVisible = 4;
    const visibleOrders = orders.slice(0, maxVisible);
    const visibleIds = new Set(visibleOrders.map((order) => order.id));

    for (const [id, elements] of this.orderCards) {
      if (!visibleIds.has(id)) {
        elements.root.remove();
        this.orderCards.delete(id);
        if (this.openGuideOrderId === id) this.openGuideOrderId = null;
      }
    }

    if (visibleOrders.length === 0) {
      this.extraCountEl.remove();
      if (this.emptyOrdersEl.parentElement !== this.orderContainer) {
        this.orderContainer.appendChild(this.emptyOrdersEl);
      }
      this.lastVisibleOrderSignature = '[]|0';
      return;
    }

    this.emptyOrdersEl.remove();
    const extraCount = orders.length - maxVisible;
    const visibleSignature = JSON.stringify(visibleOrders.map((order) => order.id)) + `|${extraCount}`;

    for (const order of visibleOrders) {
      let elements = this.orderCards.get(order.id);
      if (!elements) {
        elements = this.createOrderCard(order.id);
        this.orderCards.set(order.id, elements);
      }
      this.updateOrderCard(elements, order);
    }

    if (this.lastVisibleOrderSignature !== visibleSignature) {
      for (const order of visibleOrders) {
        const elements = this.orderCards.get(order.id);
        if (elements) this.orderContainer.appendChild(elements.root);
      }
      if (extraCount > 0) {
        const extraText = `+${extraCount}`;
        if (this.extraCountEl.textContent !== extraText) {
          this.extraCountEl.textContent = extraText;
        }
        this.orderContainer.appendChild(this.extraCountEl);
      } else {
        this.extraCountEl.remove();
      }
      this.lastVisibleOrderSignature = visibleSignature;
    }
  }

  private createOrderCard(orderId: string): OrderCardElements {
    const root = el('div', 'kch-ticket');
    root.setAttribute('role', 'group');
    const safe = el('div', 'kch-ticket__safe');
    const head = el('div', 'kch-ticket__head');
    const headNumber = el('span', 'kch-ticket__number');
    const toolsEl = el('span', 'kch-ticket__tools');
    toolsEl.setAttribute('aria-hidden', 'true');
    head.append(headNumber, toolsEl);
    const title = el('div', 'kch-ticket__title');
    const ingredientsEl = el('div', 'kch-ticket__ingredients');
    const guideButton = el('button', 'kch-ticket__guide-btn');
    guideButton.type = 'button';
    guideButton.textContent = '조리법';
    guideButton.style.display = 'none';
    const guideFrame = el('div', 'kch-guide-frame');
    guideFrame.style.display = 'none';
    const guidePanel = el('div', 'kch-guide-panel');
    guidePanel.style.display = 'none';
    guidePanel.setAttribute('role', 'region');
    guidePanel.setAttribute('aria-hidden', 'true');
    guidePanel.tabIndex = 0;
    guidePanel.style.pointerEvents = 'none';
    const panelId = `kitchen-campaign-recipe-guide-${this.nextRecipeGuidePanelId++}`;
    guidePanel.id = panelId;
    guideButton.setAttribute('aria-controls', panelId);
    guideButton.setAttribute('aria-expanded', 'false');
    const stopPropagation = (event: Event): void => event.stopPropagation();
    guideButton.addEventListener('keydown', stopPropagation);
    guideButton.addEventListener('keyup', stopPropagation);
    guidePanel.addEventListener('keydown', stopPropagation);
    guidePanel.addEventListener('keyup', stopPropagation);
    guideButton.addEventListener('pointerdown', stopPropagation);
    guideButton.addEventListener('pointerup', stopPropagation);
    guideButton.addEventListener('click', (event) => {
      event.stopPropagation();
      this.toggleRecipeGuide(orderId);
    });
    const timeTrack = el('div', 'kch-ticket__time-track');
    timeTrack.setAttribute('aria-hidden', 'true');
    const timeFill = el('div', 'kch-ticket__time-fill');
    timeTrack.appendChild(timeFill);
    safe.append(head, title, ingredientsEl, guideButton, timeTrack);
    guideFrame.appendChild(guidePanel);
    // The chalkboard popover sits outside the clipped safe rect, under the ticket.
    root.append(safe, guideFrame);
    return {
      root,
      safe,
      head,
      headNumber,
      toolsEl,
      title,
      ingredientsEl,
      guideButton,
      guideFrame,
      guidePanel,
      orderId,
      timeFill,
      recipeId: null,
      progressWidth: '100%',
      urgencyColor: '#22c55e'
    };
  }

  private updateOrderCard(elements: OrderCardElements, order: Order): void {
    const orderNumber = order.sequence > 0 ? `주문 #${order.sequence}` : '주문';
    const guide = getKitchenRecipeTicketGuide(order.recipeId);
    if (elements.recipeId !== order.recipeId) {
      this.configureRecipeGuide(elements, order.recipeId, guide);
    }
    const recipeName = guide?.recipeName ?? '알 수 없음';
    const accessibleLabel = `${orderNumber}: ${recipeName}`;
    if (elements.root.getAttribute('aria-label') !== accessibleLabel) {
      elements.root.setAttribute('aria-label', accessibleLabel);
    }
    if (elements.headNumber.textContent !== orderNumber) {
      elements.headNumber.textContent = orderNumber;
    }
    if (elements.title.textContent !== recipeName) {
      elements.title.textContent = recipeName;
    }

    const ratio =
      Number.isFinite(order.remainingTicks) &&
      Number.isFinite(order.lifetimeTicks) &&
      order.lifetimeTicks > 0
        ? Math.max(0, Math.min(1, order.remainingTicks / order.lifetimeTicks))
        : 0;
    const width = `${Math.round(ratio * 100)}%`;
    const urgencyColor = ratio <= 0.25 ? '#ef4444' : ratio <= 0.55 ? '#eab308' : '#22c55e';
    if (elements.progressWidth !== width) {
      elements.timeFill.style.width = width;
      elements.progressWidth = width;
    }
    if (elements.urgencyColor !== urgencyColor) {
      elements.timeFill.style.background = urgencyColor;
      elements.safe.style.borderTopColor = urgencyColor;
      elements.urgencyColor = urgencyColor;
    }
  }

  private configureRecipeGuide(
    elements: OrderCardElements,
    recipeId: string,
    guide: RecipeTicketGuide | null
  ): void {
    if (this.openGuideOrderId === elements.orderId) {
      this.openGuideOrderId = null;
    }
    elements.recipeId = recipeId;
    elements.ingredientsEl.replaceChildren();
    elements.toolsEl.replaceChildren();
    elements.guidePanel.replaceChildren();

    if (guide) {
      for (const ingredient of guide.ingredients) {
        const label = ingredient.count > 1 ? `${ingredient.labelKo} ×${ingredient.count}` : ingredient.labelKo;
        const sprite = createIngredientIconElement(ingredient.iconToken, TICKET_SPRITE_PX, 'oc2-ticket-ing-sprite');
        if (sprite) {
          // Real transparent sprite; the Korean name stays as tooltip + screen-reader text.
          const chip = el('span', 'kch-ticket__chip kch-ticket__chip--sprite');
          chip.title = label;
          sprite.setAttribute('aria-hidden', 'true');
          const srLabel = el('span', 'kch-sr-only');
          srLabel.textContent = label;
          chip.append(sprite, srLabel);
          if (ingredient.count > 1) {
            const countEl = el('span', 'kch-ticket__chip-count');
            countEl.textContent = `×${ingredient.count}`;
            countEl.setAttribute('aria-hidden', 'true');
            chip.appendChild(countEl);
          }
          elements.ingredientsEl.appendChild(chip);
        } else {
          // Not in the atlas (e.g. exotic DLC ingredient): the existing text chip.
          const chip = el('span', 'kch-ticket__chip');
          chip.textContent = label;
          elements.ingredientsEl.appendChild(chip);
        }
      }

      for (const tool of guide.toolTokens.slice(0, TICKET_MAX_TOOLS)) {
        const stepIcon = TICKET_TOOL_STEP_ICONS[tool];
        if (stepIcon) {
          const icon = document.createElement('img');
          icon.className = 'oc2-ticket-ing-sprite kch-ticket__tool-step-icon';
          icon.src = stepIcon.src;
          icon.alt = stepIcon.label;
          icon.title = stepIcon.label;
          icon.width = TICKET_TOOL_SPRITE_PX;
          icon.height = TICKET_TOOL_SPRITE_PX;
          elements.toolsEl.appendChild(icon);
        } else {
          const sprite = createIngredientIconElement(tool, TICKET_TOOL_SPRITE_PX, 'oc2-ticket-ing-sprite');
          if (sprite) elements.toolsEl.appendChild(sprite);
        }
      }

      const note = el('div', 'kch-guide-note');
      note.textContent = '참고 순서 · 현재 진행도 아님';
      const vessel = el('div', 'kch-guide-vessel');
      vessel.textContent = `담을 용기: ${guide.vesselName}`;
      elements.guidePanel.append(note, vessel);

      // Chalkboard ingredient row: sprites with their Korean names underneath.
      const ingredientRow = el('div', 'kch-guide-ingredients');
      for (const ingredient of guide.ingredients) {
        const item = el('span', 'kch-guide-ingredient');
        const sprite = createIngredientIconElement(ingredient.iconToken, RECIPE_SPRITE_PX, 'oc2-recipe-ing-sprite');
        if (sprite) {
          sprite.setAttribute('aria-hidden', 'true');
          item.appendChild(sprite);
        }
        const name = el('span', 'kch-guide-ingredient__name');
        name.textContent = ingredient.count > 1 ? `${ingredient.labelKo} ×${ingredient.count}` : ingredient.labelKo;
        item.appendChild(name);
        ingredientRow.appendChild(item);
      }
      elements.guidePanel.appendChild(ingredientRow);

      guide.steps.forEach((step, index) => {
        const stepEl = el('div', 'kch-guide-step');
        const icons = el('span', 'kch-guide-step__icons');
        icons.setAttribute('aria-hidden', 'true');
        for (const token of guide.stepIcons[index] ?? []) {
          const sprite = createIngredientIconElement(token, RECIPE_SPRITE_PX, 'oc2-recipe-ing-sprite');
          if (sprite) icons.appendChild(sprite);
        }
        const text = el('span', 'kch-guide-step__text');
        text.textContent = `${index + 1}. ${step}`;
        if (icons.childElementCount > 0) stepEl.appendChild(icons);
        stepEl.appendChild(text);
        elements.guidePanel.appendChild(stepEl);
      });

      const guideLabel = `${guide.recipeName} 조리법 참고`;
      if (elements.guidePanel.getAttribute('aria-label') !== guideLabel) {
        elements.guidePanel.setAttribute('aria-label', guideLabel);
      }
      if (elements.guideButton.style.display !== 'inline-flex') {
        elements.guideButton.style.display = 'inline-flex';
      }
    } else {
      if (elements.guideButton.style.display !== 'none') {
        elements.guideButton.style.display = 'none';
      }
      if (elements.ingredientsEl.style.display !== 'none') {
        elements.ingredientsEl.style.display = 'none';
      }
    }

    if (guide && elements.ingredientsEl.style.display !== 'flex') {
      elements.ingredientsEl.style.display = 'flex';
    }
    this.syncRecipeGuideExpansion();
  }

  private toggleRecipeGuide(orderId: string): void {
    this.openGuideOrderId = this.openGuideOrderId === orderId ? null : orderId;
    this.syncRecipeGuideExpansion();
  }

  private syncRecipeGuideExpansion(): void {
    for (const [orderId, elements] of this.orderCards) {
      const expanded = this.openGuideOrderId === orderId && elements.recipeId !== null;
      const expandedValue = expanded ? 'true' : 'false';
      if (elements.guideButton.getAttribute('aria-expanded') !== expandedValue) {
        elements.guideButton.setAttribute('aria-expanded', expandedValue);
      }
      const panelDisplay = expanded ? 'block' : 'none';
      if (elements.guidePanel.style.display !== panelDisplay) {
        elements.guidePanel.style.display = panelDisplay;
      }
      if (elements.guideFrame.style.display !== panelDisplay) {
        elements.guideFrame.style.display = panelDisplay;
        // Each ticket is its own stacking context (drop-shadow filter): lift the open one so a
        // wrapped second row of tickets cannot paint over its chalkboard.
        elements.root.style.zIndex = expanded ? '3' : '';
      }
      const hiddenValue = expanded ? 'false' : 'true';
      if (elements.guidePanel.getAttribute('aria-hidden') !== hiddenValue) {
        elements.guidePanel.setAttribute('aria-hidden', hiddenValue);
      }
    }
  }

  private clearOrderCards(): void {
    for (const elements of this.orderCards.values()) {
      elements.root.remove();
    }
    this.orderCards.clear();
    this.openGuideOrderId = null;
    this.emptyOrdersEl.remove();
    this.extraCountEl.remove();
    this.lastVisibleOrderSignature = '';
  }

  private computeProgress(remaining: number, lifetime: number): number | null {
    if (!Number.isFinite(remaining) || !Number.isFinite(lifetime) || lifetime <= 0) {
      return null;
    }
    return remaining / lifetime;
  }

  public dispose(): void {
    this.root.remove();
  }
}
