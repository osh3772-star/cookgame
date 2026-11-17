// 캠페인 주방 라운드 HUD. 기존 Story16HudOverlay의 반투명 남색/밝은글자/rounded 스타일 재사용.
import type { KitchenCampaignRoundSnapshot } from './KitchenCampaignRound';
import type { Order } from '../kitchen/kitchen-core';
import { buildBaseCatalog } from '../kitchen/kitchen-core';

const FONT_FAMILY = '"Segoe UI", system-ui, -apple-system, sans-serif';
const NAVY = 'rgba(30, 58, 95, 0.92)';
const TEXT_DIM = '#94a3b8';

export class KitchenCampaignHud {
  private readonly root: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly badgeEl: HTMLDivElement;
  private readonly orderContainer: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly timerEl: HTMLDivElement;
  private readonly progressBarEl: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private readonly readyCard: HTMLDivElement;
  private readonly readyTitleEl: HTMLDivElement;
  private readonly readyNoteEl: HTMLDivElement;
  private readonly startBtn: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;

  private readonly orderCatalog: readonly { id: string; labelKo: string }[];
  private readonly orderMap = new Map<string, string>();

  private lastOrdersSignature = '';

  constructor(container: HTMLElement, callbacks: { onStart: () => void; onPause: () => void }) {
    // Build catalog once in constructor for recipeId -> labelKo lookup
    this.orderCatalog = buildBaseCatalog().map((r) => ({ id: r.id, labelKo: r.labelKo }));
    for (const entry of this.orderCatalog) {
      this.orderMap.set(entry.id, entry.labelKo);
    }

    this.root = document.createElement('div');
    this.root.dataset.hud = 'kitchenCampaignHud';
    this.root.style.cssText =
      'position: fixed; inset: 0; pointer-events: none; z-index: 40; font-family: ' +
      FONT_FAMILY + ';';

    // Top-center title
    this.titleEl = document.createElement('div');
    this.titleEl.id = 'kitchen-campaign-title';
    this.titleEl.style.cssText =
      'position: fixed; top: 10px; left: 50%; transform: translateX(-50%); pointer-events: none; font-size: 13px; font-weight: 700; color: #ffffff; text-shadow: 0 2px 8px rgba(0,0,0,0.55); white-space: nowrap;';
    this.root.appendChild(this.titleEl);

    // Badge (development timing source)
    this.badgeEl = document.createElement('div');
    this.badgeEl.id = 'kitchen-campaign-badge';
    this.badgeEl.style.cssText =
      'position: fixed; top: 10px; left: 12px; pointer-events: none; font-size: 10px; font-weight: 700; color: #facc15;';
    this.root.appendChild(this.badgeEl);

    // Order container (top-left, horizontal scroll)
    this.orderContainer = document.createElement('div');
    this.orderContainer.id = 'kitchen-campaign-orders';
    this.orderContainer.style.cssText =
      'position: fixed; top: 46px; left: 12px; right: 12px; pointer-events: none; display: flex; gap: 8px; flex-wrap: wrap; max-height: 120px; overflow-y: auto; overflow-x: auto;';
    this.root.appendChild(this.orderContainer);

    // Ready card (center)
    this.readyCard = document.createElement('div');
    this.readyCard.id = 'kitchen-campaign-ready';
    this.readyCard.style.cssText =
      'position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: auto; display: none; flex-direction: column; align-items: center; gap: 10px; padding: 20px 30px; border-radius: 16px; background: rgba(15, 23, 42, 0.9); border: 3px solid #f97316; color: #ffffff; box-shadow: 0 18px 40px rgba(0,0,0,0.55); text-align: center;';
    this.root.appendChild(this.readyCard);

    this.readyTitleEl = document.createElement('div');
    this.readyTitleEl.style.cssText = 'font-size: 28px; font-weight: 900; letter-spacing: 2px;';
    this.readyCard.appendChild(this.readyTitleEl);

    this.readyNoteEl = document.createElement('div');
    this.readyNoteEl.style.cssText = 'font-size: 12px; color: #cbd5e1;';
    this.readyNoteEl.textContent = 'Enter / Start 또는 시작 버튼';
    this.readyCard.appendChild(this.readyNoteEl);

    // Start button
    this.startBtn = document.createElement('button');
    this.startBtn.id = 'kitchen-campaign-start';
    this.startBtn.type = 'button';
    this.startBtn.style.cssText =
      'padding: 10px 20px; border-radius: 8px; border: 2px solid #facc15; background: #facc15; color: #713f12; font-size: 13px; font-weight: 800; cursor: pointer; pointer-events: auto; box-shadow: 0 4px 12px rgba(250, 204, 21, 0.4);';
    this.startBtn.textContent = '시작';
    this.startBtn.addEventListener('click', callbacks.onStart);
    this.root.appendChild(this.startBtn);

    // Pause button
    this.pauseBtn = document.createElement('button');
    this.pauseBtn.id = 'kitchen-campaign-pause';
    this.pauseBtn.type = 'button';
    this.pauseBtn.style.cssText =
      'padding: 6px 12px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.45); background: rgba(30, 58, 95, 0.8); color: #f8fafc; font-size: 11px; cursor: pointer; pointer-events: auto;';
    this.pauseBtn.textContent = '일시정지';
    this.pauseBtn.addEventListener('click', callbacks.onPause);
    this.root.appendChild(this.pauseBtn);

    // Score card (bottom-left)
    this.scoreEl = document.createElement('div');
    this.scoreEl.id = 'kitchen-campaign-score';
    this.scoreEl.style.cssText =
      'position: fixed; bottom: 14px; left: 12px; display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-radius: 10px; background: ' + NAVY + '; border: 2px solid #93c5fd; color: #ffffff; box-shadow: 0 6px 18px rgba(0,0,0,0.4); font-size: 12px; pointer-events: none;';
    this.root.appendChild(this.scoreEl);

    // Timer card (bottom-right)
    this.timerEl = document.createElement('div');
    this.timerEl.id = 'kitchen-campaign-timer';
    this.timerEl.style.cssText =
      'position: fixed; bottom: 14px; right: 12px; min-width: 150px; padding: 8px 16px; border-radius: 10px; background: ' + NAVY + '; border: 2px solid #93c5fd; color: #ffffff; text-align: center; box-shadow: 0 6px 18px rgba(0,0,0,0.4); font-size: 12px; pointer-events: none;';
    this.root.appendChild(this.timerEl);

    // Progress bar
    this.progressBarEl = document.createElement('div');
    this.progressBarEl.style.cssText =
      'margin-top: 5px; height: 6px; border-radius: 999px; background: rgba(15, 23, 42, 0.7);';
    this.timerEl.appendChild(this.progressBarEl);

    // Status bar
    this.statusEl = document.createElement('div');
    this.statusEl.id = 'kitchen-campaign-status';
    this.statusEl.style.cssText =
      'position: fixed; bottom: 60px; left: 12px; right: 12px; pointer-events: none; background: rgba(30, 58, 95, 0.85); border-radius: 8px; padding: 8px 12px; color: ' + TEXT_DIM + '; font-size: 11px; line-height: 1.4;';
    this.root.appendChild(this.statusEl);

    container.appendChild(this.root);
  }

  public render(round: KitchenCampaignRoundSnapshot | null, orders: readonly Order[], actionMessage: string): void {
    if (!round) {
      this.root.style.display = 'none';
      this.readyCard.style.display = 'none';
      this.startBtn.style.display = 'none';
      this.pauseBtn.style.display = 'none';
      this.scoreEl.style.display = 'none';
      this.timerEl.style.display = 'none';
      this.statusEl.style.display = 'none';
      this.badgeEl.style.display = 'none';
      return;
    }

    this.root.style.display = 'block';
    this.readyCard.style.display = 'none';
    this.startBtn.style.display = 'block';
    this.pauseBtn.style.display = 'block';
    this.scoreEl.style.display = 'block';
    this.timerEl.style.display = 'block';
    this.statusEl.style.display = 'block';
    this.badgeEl.style.display = 'none';

    if (this.titleEl.textContent !== round.title) {
      this.titleEl.textContent = round.title;
    }

    if (round.timingSource === 'development') {
      if (this.badgeEl.style.display === 'none') {
        this.badgeEl.style.display = 'block';
      }
      if (this.badgeEl.textContent !== '임시 제한시간') {
        this.badgeEl.textContent = '임시 제한시간';
      }
    } else {
      this.badgeEl.style.display = 'none';
    }

    if (round.phase === 'READY') {
      this.readyCard.style.display = 'flex';
      this.startBtn.style.display = 'block';
      this.pauseBtn.style.display = 'none';
      return;
    }
    this.readyCard.style.display = 'none';

    if (round.phase === 'ENDED') {
      this.startBtn.style.display = 'none';
      this.pauseBtn.style.display = 'none';
    } else {
      this.pauseBtn.style.display = 'block';
    }

    this.updateOrders(orders);

    const scoreText = `${round.score}${round.isTestScore ? ' 개발 점수' : ''}`;
    this.scoreEl.textContent = scoreText;

    this.timerEl.textContent = round.formattedTime;

    const ratio = this.computeProgress(round.remainingSeconds, round.durationSeconds);
    if (ratio !== null) {
      const progress = Math.max(0, Math.min(1, ratio));
      this.progressBarEl.style.width = `${progress * 100}%`;
      this.progressBarEl.style.background = progress <= 0.2 ? '#f59e0b' : '#22c55e';
    }

    this.statusEl.textContent = actionMessage;
  }

  private updateOrders(orders: readonly Order[]): void {
    const sig = orders
      .map((o) => `${o.recipeId}|${o.sequence}|${o.remainingTicks}|${o.lifetimeTicks}`)
      .join('|');
    if (sig === this.lastOrdersSignature) {
      return;
    }
    this.lastOrdersSignature = sig;

    this.orderContainer.innerHTML = '';
    if (orders.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = '주문 대기';
      empty.style.cssText = 'color: ' + TEXT_DIM + '; font-size: 10px;';
      this.orderContainer.appendChild(empty);
      return;
    }

    const maxVisible = 4;
    const visible = orders.slice(0, maxVisible);
    const extraCount = orders.length - maxVisible;

    for (const order of visible) {
      const card = document.createElement('div');
      card.style.cssText =
        'width: 118px; background: rgba(248, 250, 252, 0.96); border: 2px solid #cbd5e1; border-top: 6px solid #22c55e; border-radius: 8px; padding: 6px; color: #0f172a; box-shadow: 0 4px 12px rgba(0,0,0,0.28); display: flex; flex-direction: column; gap: 4px;';
      const head = document.createElement('div');
      head.style.cssText = 'font-size: 10px; color: #475569; font-weight: 700; display: flex; justify-content: space-between;';
      head.textContent = order.sequence === 0 ? order.recipeId : `#${order.sequence}`;
      const title = document.createElement('div');
      title.style.cssText = 'font-size: 11px; font-weight: 800; line-height: 1.2; min-height: 26px;';
      title.textContent = this.orderMap.get(order.recipeId) ?? '알 수 없음';
      const rem = order.remainingTicks;
      const life = order.lifetimeTicks;
      const ratio = life > 0 && Number.isFinite(rem) && Number.isFinite(life) ? Math.max(0, Math.min(1, rem / life)) : 0;
      const remText = `${Math.ceil(rem)}/${life}`;
      const ingRow = document.createElement('div');
      ingRow.style.cssText = 'font-size: 9px; color: #64748b;';
      ingRow.textContent = `${remText} 남은 주문`;
      card.append(head, title, ingRow);
      this.orderContainer.appendChild(card);
    }

    if (extraCount > 0) {
      const extra = document.createElement('div');
      extra.textContent = `+${extraCount}`;
      extra.style.cssText = 'font-size: 10px; color: #475569; font-weight: 700;';
      this.orderContainer.appendChild(extra);
    }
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
