import './story16-hud.css';
import { createIngredientIconElement } from '../frontend/ingredient-icon-atlas';
import type {
  Story16PreparedIngredientId,
  Story16StageId,
  Story16StateSnapshot,
  Story16StationSpec
} from './story-1-6-types';

export interface Story16HudCallbacks {
  readonly onStartCountdown: () => void;
  readonly onTransitionStage: (stage: Story16StageId) => void;
  readonly onResetPreset: (
    preset: 'salads_3' | 'ps4_163232' | 'ps4_163240' | 'coexistence_163254'
  ) => void;
  readonly onEnsureSushiCoexistence: () => void;
  readonly onQuickInteract: () => void;
  readonly onQuickChop: () => void;
  readonly onToggleWashMode: () => void;
  readonly onToggleTouchPad: () => void;
  readonly onToggleQualityTier: () => void;
  readonly onRunAutoVerify: () => void;
  /** Local single-play pause (P). Optional so older hosts keep working. */
  readonly onTogglePause?: () => void;
}

const INGREDIENT_BADGE: Readonly<
  Record<
    Story16PreparedIngredientId | 'fish' | 'shrimp' | 'rice',
    { readonly shortKo: string; readonly bg: string; readonly fg: string }
  >
> = {
  lettuce: { shortKo: '양상추', bg: '#16a34a', fg: '#ffffff' },
  tomato: { shortKo: '토마토', bg: '#dc2626', fg: '#ffffff' },
  cucumber: { shortKo: '오이', bg: '#059669', fg: '#ffffff' },
  nori: { shortKo: '김', bg: '#1e293b', fg: '#e2e8f0' },
  rice: { shortKo: '쌀', bg: '#f8fafc', fg: '#0f172a' },
  cooked_rice: { shortKo: '익힌밥🍲', bg: '#f8fafc', fg: '#0f172a' },
  fish: { shortKo: '생선', bg: '#0369a1', fg: '#ffffff' },
  shrimp: { shortKo: '새우', bg: '#be185d', fg: '#ffffff' }
};

const CHOPPED_ORDER_INGREDIENTS = new Set<string>(['lettuce', 'tomato', 'cucumber', 'fish', 'shrimp']);

function addTicketIcon(slot: HTMLElement, token: string, label: string, size: number, className: string): boolean {
  const icon = createIngredientIconElement(token, size, className)
    ?? (token === 'cooked_rice' ? createIngredientIconElement('rice', size, className) : null);
  if (!icon) return false;

  icon.setAttribute('aria-hidden', 'true');
  slot.setAttribute('role', 'img');
  slot.setAttribute('aria-label', label);
  slot.title = label;
  slot.append(icon);
  return true;
}

function hasFubukiQueryFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('fubuki') === '1';
  } catch {
    return false;
  }
}

function appendBoldLine(parent: HTMLElement, parts: readonly (string | { readonly bold: string })[]): void {
  const line = document.createElement('div');
  for (const part of parts) {
    if (typeof part === 'string') {
      line.append(document.createTextNode(part));
    } else {
      const strong = document.createElement('b');
      strong.textContent = part.bold;
      line.append(strong);
    }
  }
  parent.append(line);
}

/**
 * Story 1-6 Gameplay HUD matching shipped Overcooked HUD assets and PS4/Solo reference anchors:
 * - Top-Left: Active order ticket queue (`hud-order-ticket-paper.png`)
 * - Bottom-Left: Coin + score plaque (`hud-score-panel.png` + `hud-score-gold-coin.png`)
 * - Bottom-Right: Remaining time plaque + hourglass (`hud-timer-panel.png` + `hud-timer-hourglass.png`)
 * - Center (when READY): `READY?` plaque (`round-ready-plaque.png`) + `ui-tab-*` start button
 * - Top-Right: Compact pause + collapsible dev/QA drawer (auto-expanded only when `fubuki=1`)
 */
export class Story16HudOverlay {
  private readonly root: HTMLDivElement;
  private readonly ordersBarEl: HTMLDivElement;
  private readonly scoreCardEl: HTMLDivElement;
  private readonly scoreValEl: HTMLDivElement;
  private readonly scoreMetaEl: HTMLDivElement;
  private readonly timerCardEl: HTMLDivElement;
  private readonly timerValEl: HTMLDivElement;
  private readonly timerFillEl: HTMLDivElement;
  private readonly timerPhaseEl: HTMLDivElement;
  private readonly readyOverlayEl: HTMLDivElement;
  private readonly controlPanelEl: HTMLDivElement;
  private readonly toggleControlsBtn: HTMLButtonElement;
  private readonly controlDrawerEl: HTMLDivElement;
  private readonly statusLineEl: HTMLDivElement;
  private readonly washBtn: HTMLButtonElement;
  private readonly touchBtn: HTMLButtonElement;
  private readonly qualityBtn: HTMLButtonElement;
  private readonly stageButtons: HTMLButtonElement[] = [];

  private controlsExpanded: boolean;
  private lastOrderSig = '';

  constructor(
    container: HTMLElement,
    private readonly cb: Story16HudCallbacks
  ) {
    this.controlsExpanded = hasFubukiQueryFlag();

    this.root = document.createElement('div');
    this.root.id = 'story16-hud-root';

    // 1. Top-Left Order Cards Queue
    this.ordersBarEl = document.createElement('div');
    this.ordersBarEl.id = 'story16-orders-bar';

    // 2. Bottom-Left Coin + Score Card
    this.scoreCardEl = document.createElement('div');
    this.scoreCardEl.id = 'story16-score-card';

    const scorePlaque = document.createElement('div');
    scorePlaque.className = 'story16-score-plaque';
    const scoreCoin = document.createElement('div');
    scoreCoin.className = 'story16-score-coin';
    scoreCoin.setAttribute('aria-hidden', 'true');
    const scoreSafe = document.createElement('div');
    scoreSafe.className = 'story16-score-safe';
    this.scoreValEl = document.createElement('div');
    this.scoreValEl.id = 'story16-score-val';
    this.scoreValEl.textContent = '0';
    scoreSafe.append(this.scoreValEl);
    scorePlaque.append(scoreCoin, scoreSafe);

    this.scoreMetaEl = document.createElement('div');
    this.scoreMetaEl.className = 'story16-score-meta';
    this.scoreMetaEl.textContent = 'TEST 점수(산식 UNMEASURED)';
    this.scoreCardEl.append(scorePlaque, this.scoreMetaEl);

    // 3. Bottom-Right Timer Card + Hourglass
    this.timerCardEl = document.createElement('div');
    this.timerCardEl.id = 'story16-timer-card';

    const timerPlaque = document.createElement('div');
    timerPlaque.className = 'story16-timer-plaque';
    const timerHourglass = document.createElement('div');
    timerHourglass.className = 'story16-timer-hourglass';
    timerHourglass.setAttribute('aria-hidden', 'true');
    const timerSafe = document.createElement('div');
    timerSafe.className = 'story16-timer-safe';
    this.timerValEl = document.createElement('div');
    this.timerValEl.id = 'story16-timer-val';
    this.timerValEl.textContent = '04:10';
    const timerTrack = document.createElement('div');
    timerTrack.className = 'story16-timer-track';
    this.timerFillEl = document.createElement('div');
    this.timerFillEl.className = 'story16-timer-fill';
    timerTrack.append(this.timerFillEl);
    timerSafe.append(this.timerValEl, timerTrack);
    timerPlaque.append(timerHourglass, timerSafe);

    this.timerPhaseEl = document.createElement('div');
    this.timerPhaseEl.className = 'story16-timer-phase';
    this.timerPhaseEl.textContent = 'READY 정지';
    this.timerCardEl.append(timerPlaque, this.timerPhaseEl);

    // 4. Center READY? Banner (`round-ready-plaque.png` + `ui-tab-*` start CTA)
    this.readyOverlayEl = document.createElement('div');
    this.readyOverlayEl.id = 'story16-ready-banner';

    const readyPlaque = document.createElement('div');
    readyPlaque.className = 'story16-ready-plaque';
    const readySafe = document.createElement('div');
    readySafe.className = 'story16-ready-plaque__safe';
    const readyTitle = document.createElement('div');
    readyTitle.className = 'story16-ready-title';
    readyTitle.textContent = 'READY?';
    readySafe.append(readyTitle);
    readyPlaque.append(readySafe);

    const readySubcard = document.createElement('div');
    readySubcard.className = 'story16-ready-subcard';
    const readyNote = document.createElement('div');
    readyNote.className = 'story16-ready-note';
    readyNote.textContent =
      '초기 HUD 04:10 · 0점 대기 | 정확한 타이머 시작 프레임은 UNMEASURED (시작 신호 분리)';
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.id = 'btn-story16-start';
    startBtn.className = 'story16-ui-tab';
    startBtn.textContent = '시작 신호 보내기 (Enter)';
    startBtn.addEventListener('click', () => this.cb.onStartCountdown());
    readySubcard.append(readyNote, startBtn);
    this.readyOverlayEl.append(readyPlaque, readySubcard);

    // 5. Top-Right Compact Bar + Collapsible Stage/QA Control Drawer
    this.controlPanelEl = document.createElement('div');
    this.controlPanelEl.id = 'story16-control-panel';
    this.controlPanelEl.dataset.expanded = String(this.controlsExpanded);

    const controlBar = document.createElement('div');
    controlBar.className = 'story16-control-bar';

    const btnPause = document.createElement('button');
    btnPause.type = 'button';
    btnPause.id = 'btn-story16-pause';
    btnPause.className = 'story16-ui-tab story16-ui-tab--compact';
    btnPause.textContent = '일시정지 (P)';
    btnPause.addEventListener('click', () => this.cb.onTogglePause?.());

    this.toggleControlsBtn = document.createElement('button');
    this.toggleControlsBtn.type = 'button';
    this.toggleControlsBtn.id = 'btn-story16-toggle-controls';
    this.toggleControlsBtn.className = 'story16-ui-tab story16-ui-tab--compact';
    this.toggleControlsBtn.setAttribute('aria-controls', 'story16-control-drawer');
    this.syncDrawerToggleState();
    this.toggleControlsBtn.addEventListener('click', (ev) => {
      this.controlsExpanded = !this.controlsExpanded;
      this.controlPanelEl.dataset.expanded = String(this.controlsExpanded);
      this.syncDrawerToggleState();
      if (ev.detail > 0) this.toggleControlsBtn.blur();
    });

    controlBar.append(btnPause, this.toggleControlsBtn);

    this.controlDrawerEl = document.createElement('div');
    this.controlDrawerEl.id = 'story16-control-drawer';
    this.controlDrawerEl.className = 'story16-control-drawer';

    const title = document.createElement('div');
    const titleStrong = document.createElement('strong');
    titleStrong.textContent = '본편 1-6 프로토타입 (후보 경로) ';
    const titleTag = document.createElement('span');
    titleTag.style.color = '#fbbf24';
    titleTag.textContent = '[TEST 규칙·미측정 분리]';
    title.append(titleStrong, titleTag);
    this.controlDrawerEl.appendChild(title);

    const stageGrid = document.createElement('div');
    stageGrid.className = 'story16-stage-grid';
    const stageDefs: readonly [Story16StageId, string][] = [
      ['balloon', '1: 열기구 (163232)'],
      ['balloon_storm', '2: 폭풍·화재 (163240)'],
      ['descent', '3: 구름 낙하 (163254)'],
      ['sushi_restaurant_after_crash', '4: 착지 후 식당 (163303)']
    ];
    for (const [id, label] of stageDefs) {
      const btn = this.makeControlBtn(label, () => this.cb.onTransitionStage(id));
      btn.dataset.stageBtn = id;
      this.stageButtons.push(btn);
      stageGrid.appendChild(btn);
    }
    this.controlDrawerEl.appendChild(stageGrid);

    const actionGrid = document.createElement('div');
    actionGrid.className = 'story16-action-grid';
    const btnSalads = this.makeControlBtn('샐러드 3종 큐(TEST)', () =>
      this.cb.onResetPreset('salads_3')
    );
    btnSalads.id = 'btn-story16-reset-salads';
    const btnSushiCoexist = this.makeControlBtn('오이 초밥 카드 추가', () =>
      this.cb.onEnsureSushiCoexistence()
    );
    btnSushiCoexist.id = 'btn-story16-add-sushi';
    const btnInteract = this.makeControlBtn('상호작용 (Space)', () => this.cb.onQuickInteract());
    const btnChop = this.makeControlBtn('썰기·설거지 (C)', () => this.cb.onQuickChop());
    this.washBtn = this.makeControlBtn('설거지 모드: OFF', () => this.cb.onToggleWashMode());
    this.washBtn.id = 'btn-story16-toggle-wash';
    this.washBtn.dataset.tone = 'info';
    this.touchBtn = this.makeControlBtn('터치패드: AUTO', () => this.cb.onToggleTouchPad());
    this.touchBtn.id = 'btn-story16-toggle-touch';
    this.touchBtn.dataset.tone = 'info';
    this.qualityBtn = this.makeControlBtn('화질: HIGH', () => this.cb.onToggleQualityTier());
    this.qualityBtn.id = 'btn-story16-toggle-quality';
    this.qualityBtn.dataset.tone = 'warn';
    const btnVerify = this.makeControlBtn('자체 검증 실행', () => this.cb.onRunAutoVerify());
    btnVerify.id = 'btn-story16-auto-verify';
    btnVerify.dataset.tone = 'verify';

    actionGrid.append(
      btnSalads,
      btnSushiCoexist,
      btnInteract,
      btnChop,
      this.washBtn,
      this.touchBtn,
      this.qualityBtn,
      btnVerify
    );
    this.controlDrawerEl.appendChild(actionGrid);

    this.statusLineEl = document.createElement('div');
    this.statusLineEl.id = 'story16-status-readout';
    this.controlDrawerEl.appendChild(this.statusLineEl);

    const keyHint = document.createElement('div');
    keyHint.className = 'story16-key-hint';
    keyHint.textContent =
      '조작: WASD/방향키 이동 · Space 집기/담기/배식 · C 썰기 · V 셰프 교대 · P 일시정지 · 1~4 단계전환';
    this.controlDrawerEl.appendChild(keyHint);

    this.controlPanelEl.append(controlBar, this.controlDrawerEl);

    this.root.append(
      this.ordersBarEl,
      this.scoreCardEl,
      this.timerCardEl,
      this.readyOverlayEl,
      this.controlPanelEl
    );
    container.appendChild(this.root);
  }

  private syncDrawerToggleState(): void {
    this.toggleControlsBtn.setAttribute('aria-expanded', String(this.controlsExpanded));
    this.toggleControlsBtn.textContent = this.controlsExpanded ? '개발 도구 ▴' : '개발 도구 ▾';
  }

  private makeControlBtn(text: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'story16-ctrl-btn';
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }

  public render(snap: Story16StateSnapshot, nearestStation: Story16StationSpec | null): void {
    this.readyOverlayEl.style.display = snap.phase === 'READY' ? 'flex' : 'none';

    const orderSig = JSON.stringify(
      snap.orderQueue.map((o) => [o.orderId, o.recipeKind, o.requiredIngredients])
    );
    if (this.lastOrderSig !== orderSig) {
      this.lastOrderSig = orderSig;
      this.ordersBarEl.replaceChildren();
      for (const card of snap.orderQueue) {
        const ticket = document.createElement('div');
        ticket.className = 'story16-order-ticket';
        ticket.dataset.orderId = card.orderId;
        ticket.dataset.recipeKind = card.recipeKind;

        const safe = document.createElement('div');
        safe.className = 'story16-order-ticket__safe';

        const head = document.createElement('div');
        head.className = 'story16-order-ticket__head';
        const idSpan = document.createElement('span');
        idSpan.textContent = card.orderId;
        const tagSpan = document.createElement('span');
        tagSpan.textContent = 'TEST';
        head.append(idSpan, tagSpan);

        const title = document.createElement('div');
        title.className = 'story16-order-ticket__title';
        title.textContent = card.labelKo;

        const ingRow = document.createElement('div');
        ingRow.className = 'story16-order-ticket__ingredients';
        for (const ing of card.requiredIngredients) {
          const badge = INGREDIENT_BADGE[ing];
          const pill = document.createElement('span');
          pill.className = 'story16-order-ticket__pill';
          if (addTicketIcon(pill, ing, badge.shortKo, 26, 's16-ing-sprite')) {
            pill.classList.add('story16-order-ticket__pill--sprite');
          } else {
            pill.textContent = badge.shortKo;
            pill.style.background = badge.bg;
            pill.style.color = badge.fg;
          }
          ingRow.appendChild(pill);
        }

        const prepRow = document.createElement('div');
        prepRow.className = 'story16-order-ticket__prep';
        const tools: [string, string][] = [];
        if (card.requiredIngredients.some((id) => CHOPPED_ORDER_INGREDIENTS.has(id))) {
          tools.push(['knife', '썰기']);
        }
        if (card.requiredIngredients.some((id: string) => id === 'cooked_rice' || id === 'rice')) {
          tools.push(['pot', '밥 짓기']);
        }
        tools.push(['plate', '접시에 담기']);
        for (const [token, label] of tools) {
          const cue = document.createElement('span');
          cue.className = 'story16-order-ticket__cue';
          if (!addTicketIcon(cue, token, label, 16, 's16-prep-sprite')) {
            cue.textContent = label;
          }
          prepRow.append(cue);
        }

        safe.append(head, title, ingRow, prepRow);
        ticket.appendChild(safe);
        this.ordersBarEl.appendChild(ticket);
      }

      if (snap.orderQueue.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'story16-orders-empty';
        empty.textContent = '모든 테스트 주문 완료!';
        this.ordersBarEl.appendChild(empty);
      }
    }

    // Score update (real state only; never generate synthetic stars or score)
    this.scoreValEl.textContent = String(snap.score);
    this.scoreMetaEl.textContent = `${snap.isTestConfigOnly ? 'TEST 점수(산식 UNMEASURED)' : '외부 규칙 점수'}${snap.comboStreak > 1 ? ` · ${snap.comboStreak}x` : ''}`;

    // Timer update
    const ratio = Math.max(0, Math.min(1, snap.remainingSeconds / 250));
    const barColor = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
    this.timerValEl.textContent = snap.formattedTime;
    this.timerFillEl.style.width = `${(ratio * 100).toFixed(1)}%`;
    this.timerFillEl.style.background = barColor;
    this.timerPhaseEl.textContent =
      snap.phase === 'READY'
        ? 'READY 정지'
        : snap.phase === 'ENDED'
          ? '라운드 종료'
          : '진행 중 (첫 배식 전 감소)';

    for (const btn of this.stageButtons) {
      btn.dataset.active = String(btn.dataset.stageBtn === snap.stage);
    }

    const isDirtyMode = snap.plateReturnMode === 'dirty';
    this.washBtn.textContent = isDirtyMode ? '설거지 모드: ON' : '설거지 모드: OFF';
    this.washBtn.dataset.active = String(isDirtyMode);

    const heldText = !snap.heldItem
      ? '없음'
      : snap.heldItem.kind === 'dirty_plate'
        ? '오염 접시 (싱크대 C 2타)'
        : snap.heldItem.kind === 'plate'
          ? `접시 [${snap.heldItem.ingredients.join('+') || '빈 접시'}]`
          : `${snap.heldItem.kind}:${snap.heldItem.ingredient}`;

    const otherChefs = Object.entries(snap.heldItemsByActor)
      .filter(([id]) => id !== snap.activeActorId)
      .map(
        ([id, item]) =>
          `${id} ${item ? (item.kind === 'plate' ? '접시' : item.kind === 'dirty_plate' ? '더러운 접시' : item.ingredient) : '빈손'}`
      )
      .join(' · ');

    this.statusLineEl.replaceChildren();
    appendBoldLine(this.statusLineEl, [
      '단계: ',
      { bold: snap.stage },
      ' · 공존(샐러드+초밥): ',
      { bold: snap.hasUnfinishedSaladAndSushiCoexistence ? 'YES' : 'NO' }
    ]);
    appendBoldLine(this.statusLineEl, [
      '셰프: ',
      { bold: snap.activeActorId },
      ' 조작 중 (V 교대)',
      otherChefs ? ` · 대기 ${otherChefs}` : ''
    ]);
    appendBoldLine(this.statusLineEl, [
      `손: ${heldText} · 규칙: ${snap.ruleModuleId} (콤보 ${snap.comboStreak} · 만료 ${snap.expiredOrderCount})`
    ]);
    appendBoldLine(this.statusLineEl, [
      `근접 작업대: ${nearestStation ? `${nearestStation.labelKo} (${nearestStation.stationId})` : '없음'}`
    ]);
    appendBoldLine(this.statusLineEl, [`안내: ${snap.lastActionMessage}`]);

    const unmeasuredLine = document.createElement('div');
    unmeasuredLine.style.color = '#94a3b8';
    unmeasuredLine.textContent = 'UNMEASURED: 추락시점·주문주기RNG·생선초밥·팁/배수/벌점';
    this.statusLineEl.append(unmeasuredLine);
  }

  public setTouchSafeBottomMargin(bottomPx: number): void {
    const px = `${Math.max(14, Math.round(bottomPx))}px`;
    this.scoreCardEl.style.bottom = px;
    this.timerCardEl.style.bottom = px;
  }

  public syncDeviceControls(touchForceVisible: boolean, qualityTier: 'high' | 'low'): void {
    this.touchBtn.textContent = touchForceVisible ? '터치패드: ON' : '터치패드: AUTO';
    this.touchBtn.dataset.active = String(touchForceVisible);

    const isLowQuality = qualityTier === 'low';
    this.qualityBtn.textContent = isLowQuality ? '화질: LOW' : '화질: HIGH';
    this.qualityBtn.dataset.active = String(isLowQuality);
  }

  public dispose(): void {
    this.root.remove();
  }
}
