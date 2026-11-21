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
  Record<Story16PreparedIngredientId, { readonly shortKo: string; readonly bg: string; readonly fg: string }>
> = {
  lettuce: { shortKo: '양상추', bg: '#16a34a', fg: '#ffffff' },
  tomato: { shortKo: '토마토', bg: '#dc2626', fg: '#ffffff' },
  cucumber: { shortKo: '오이', bg: '#059669', fg: '#ffffff' },
  nori: { shortKo: '김', bg: '#1e293b', fg: '#e2e8f0' },
  cooked_rice: { shortKo: '익힌밥🍲', bg: '#f8fafc', fg: '#0f172a' }
};

/**
 * Story 1-6 Gameplay HUD matching PS4 & Solo reference frames:
 * - Top-Left: Active order cards (salads + cucumber sushi coexistence)
 * - Bottom-Left: Coin score + explicit `[TEST 설정 · 산식 UNMEASURED]` marker
 * - Bottom-Right: Remaining time clock (`04:10` start, counts down after separate start signal)
 * - Center (when READY): `READY?` banner with start trigger button / Enter shortcut
 * - Top-Right: External transition controls (`balloon` -> `balloon_storm` -> `descent` -> `sushi_restaurant_after_crash`)
 */
export class Story16HudOverlay {
  private readonly root: HTMLDivElement;
  private readonly ordersBarEl: HTMLDivElement;
  private readonly scoreCardEl: HTMLDivElement;
  private readonly timerCardEl: HTMLDivElement;
  private readonly readyOverlayEl: HTMLDivElement;
  private readonly controlPanelEl: HTMLDivElement;
  private readonly statusLineEl: HTMLDivElement;

  private lastOrderSig = '';

  constructor(
    container: HTMLElement,
    private readonly cb: Story16HudCallbacks
  ) {
    this.root = document.createElement('div');
    this.root.id = 'story16-hud-root';
    this.root.style.cssText = `
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 40;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    `;

    // 1. Top-Left Order Cards Queue (`01_장면별_주문타이머점수.jpg`)
    this.ordersBarEl = document.createElement('div');
    this.ordersBarEl.id = 'story16-orders-bar';
    this.ordersBarEl.style.cssText = `
      position: fixed;
      top: 10px;
      left: 10px;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      max-width: 720px;
      pointer-events: none;
    `;

    // 2. Bottom-Left Coin Score + TEST disclosure
    this.scoreCardEl = document.createElement('div');
    this.scoreCardEl.id = 'story16-score-card';
    this.scoreCardEl.style.cssText = `
      position: fixed;
      bottom: 14px;
      left: 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      border-radius: 10px;
      background: rgba(30, 58, 95, 0.92);
      border: 2px solid #93c5fd;
      color: #ffffff;
      box-shadow: 0 6px 18px rgba(0,0,0,0.4);
    `;

    // 3. Bottom-Right Remaining Timer Clock (`04:10` start)
    this.timerCardEl = document.createElement('div');
    this.timerCardEl.id = 'story16-timer-card';
    this.timerCardEl.style.cssText = `
      position: fixed;
      bottom: 14px;
      right: 14px;
      min-width: 150px;
      padding: 8px 16px;
      border-radius: 10px;
      background: rgba(30, 58, 95, 0.92);
      border: 2px solid #93c5fd;
      color: #ffffff;
      text-align: center;
      box-shadow: 0 6px 18px rgba(0,0,0,0.4);
    `;

    // 4. Center READY? Banner (`solo-ready-04-10.jpg`)
    this.readyOverlayEl = document.createElement('div');
    this.readyOverlayEl.id = 'story16-ready-banner';
    this.readyOverlayEl.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      pointer-events: auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 20px 30px;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.9);
      border: 3px solid #f97316;
      color: #ffffff;
      box-shadow: 0 18px 40px rgba(0,0,0,0.55);
      text-align: center;
    `;
    const readyTitle = document.createElement('div');
    readyTitle.textContent = 'READY?';
    readyTitle.style.cssText =
      'font-size: 38px; font-weight: 900; letter-spacing: 2px; color: #ffffff; background: #ea580c; padding: 6px 22px; border-radius: 10px; border: 2px solid #ffffff;';
    const readyNote = document.createElement('div');
    readyNote.textContent =
      '초기 HUD 04:10 · 0점 대기 | 정확한 타이머 시작 프레임은 UNMEASURED (시작 신호 분리)';
    readyNote.style.cssText = 'font-size: 12px; color: #cbd5e1; max-width: 340px;';
    const startBtn = this.makeBtn('시작 신호 보내기 (Enter)', () => this.cb.onStartCountdown(), '#16a34a');
    startBtn.id = 'btn-story16-start';
    this.readyOverlayEl.append(readyTitle, readyNote, startBtn);

    // 5. Top-Right Stage & Dev Controls Panel (`외부 전환 / 테스트 입력 패널`)
    this.controlPanelEl = document.createElement('div');
    this.controlPanelEl.id = 'story16-control-panel';
    this.controlPanelEl.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      width: 325px;
      pointer-events: auto;
      background: rgba(15, 23, 42, 0.88);
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.35);
      border-radius: 10px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      font-size: 11.5px;
      backdrop-filter: blur(8px);
    `;

    const title = document.createElement('div');
    title.innerHTML =
      '<strong>본편 1-6 프로토타입 (후보 경로)</strong> <span style="color:#fbbf24">[TEST 규칙·미측정 분리]</span>';
    this.controlPanelEl.appendChild(title);

    const stageGrid = document.createElement('div');
    stageGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    const stageDefs: readonly [Story16StageId, string][] = [
      ['balloon', '1: 열기구 (163232)'],
      ['balloon_storm', '2: 폭풍·화재 (163240)'],
      ['descent', '3: 구름 낙하 (163254)'],
      ['sushi_restaurant_after_crash', '4: 착지 후 식당 (163303)']
    ];
    for (const [id, label] of stageDefs) {
      const btn = this.makeBtn(label, () => this.cb.onTransitionStage(id));
      btn.dataset.stageBtn = id;
      stageGrid.appendChild(btn);
    }
    this.controlPanelEl.appendChild(stageGrid);

    const actionGrid = document.createElement('div');
    actionGrid.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;';
    const btnSalads = this.makeBtn('샐러드 3종 큐(TEST)', () => this.cb.onResetPreset('salads_3'));
    btnSalads.id = 'btn-story16-reset-salads';
    const btnSushiCoexist = this.makeBtn('오이 초밥 카드 추가', () =>
      this.cb.onEnsureSushiCoexistence()
    );
    btnSushiCoexist.id = 'btn-story16-add-sushi';
    const btnInteract = this.makeBtn('상호작용 (Space)', () => this.cb.onQuickInteract());
    const btnChop = this.makeBtn('썰기·설거지 (C)', () => this.cb.onQuickChop());
    const btnWash = this.makeBtn('설거지 모드: OFF', () => this.cb.onToggleWashMode());
    btnWash.id = 'btn-story16-toggle-wash';
    const btnTouch = this.makeBtn('터치패드: AUTO', () => this.cb.onToggleTouchPad());
    btnTouch.id = 'btn-story16-toggle-touch';
    const btnQuality = this.makeBtn('화질: HIGH', () => this.cb.onToggleQualityTier());
    btnQuality.id = 'btn-story16-toggle-quality';
    const btnVerify = this.makeBtn('자체 검증 실행', () => this.cb.onRunAutoVerify(), '#0f766e');
    btnVerify.id = 'btn-story16-auto-verify';
    const btnPause = this.makeBtn('일시정지 (P)', () => this.cb.onTogglePause?.(), '#7c2d12');
    btnPause.id = 'btn-story16-pause';
    actionGrid.append(
      btnPause,
      btnSalads,
      btnSushiCoexist,
      btnInteract,
      btnChop,
      btnWash,
      btnTouch,
      btnQuality,
      btnVerify
    );
    this.controlPanelEl.appendChild(actionGrid);

    this.statusLineEl = document.createElement('div');
    this.statusLineEl.id = 'story16-status-readout';
    this.statusLineEl.style.cssText =
      'background:rgba(2,6,23,0.65);padding:6px 8px;border-radius:6px;font-family:ui-monospace,Consolas,monospace;font-size:10.5px;line-height:1.45;color:#cbd5e1;';
    this.controlPanelEl.appendChild(this.statusLineEl);

    const keyHint = document.createElement('div');
    keyHint.textContent = '조작: WASD/방향키 이동 · Space 집기/담기/배식 · C 썰기 · V 셰프 교대 · P 일시정지 · 1~4 단계전환';
    keyHint.style.cssText = 'color:#94a3b8;font-size:10.5px;';
    this.controlPanelEl.appendChild(keyHint);

    this.root.append(
      this.ordersBarEl,
      this.scoreCardEl,
      this.timerCardEl,
      this.readyOverlayEl,
      this.controlPanelEl
    );
    container.appendChild(this.root);
  }

  private makeBtn(text: string, onClick: () => void, bg = '#1e293b'): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.style.cssText = `
      padding: 5px 8px;
      border-radius: 6px;
      border: 1px solid rgba(148,163,184,0.45);
      background: ${bg};
      color: #f8fafc;
      font-size: 11px;
      cursor: pointer;
    `;
    btn.addEventListener('click', onClick);
    return btn;
  }

  public render(snap: Story16StateSnapshot, nearestStation: Story16StationSpec | null): void {
    this.readyOverlayEl.style.display = snap.phase === 'READY' ? 'flex' : 'none';

    // Update order cards only when changed
    const orderSig = JSON.stringify(
      snap.orderQueue.map((o) => [o.orderId, o.recipeKind, o.requiredIngredients])
    );
    if (this.lastOrderSig !== orderSig) {
      this.lastOrderSig = orderSig;
      this.ordersBarEl.innerHTML = '';
      for (const card of snap.orderQueue) {
        const el = document.createElement('div');
        el.dataset.orderId = card.orderId;
        el.dataset.recipeKind = card.recipeKind;
        el.style.cssText = `
          width: 118px;
          background: rgba(248, 250, 252, 0.96);
          border: 2px solid #cbd5e1;
          border-top: 6px solid #22c55e;
          border-radius: 8px;
          padding: 6px;
          color: #0f172a;
          box-shadow: 0 4px 12px rgba(0,0,0,0.28);
          display: flex;
          flex-direction: column;
          gap: 4px;
        `;
        const head = document.createElement('div');
        head.style.cssText = 'font-size:10px;color:#475569;font-weight:700;display:flex;justify-content:space-between;';
        head.innerHTML = `<span>${card.orderId}</span><span>TEST</span>`;

        const title = document.createElement('div');
        title.textContent = card.labelKo;
        title.style.cssText = 'font-size:11.5px;font-weight:800;line-height:1.2;min-height:26px;';

        const ingRow = document.createElement('div');
        ingRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;';
        for (const ing of card.requiredIngredients) {
          const b = INGREDIENT_BADGE[ing];
          const pill = document.createElement('span');
          pill.textContent = b.shortKo;
          pill.style.cssText = `font-size:9.5px;font-weight:700;padding:2px 4px;border-radius:4px;background:${b.bg};color:${b.fg};`;
          ingRow.appendChild(pill);
        }

        el.append(head, title, ingRow);
        this.ordersBarEl.appendChild(el);
      }
      if (snap.orderQueue.length === 0) {
        const empty = document.createElement('div');
        empty.textContent = '모든 테스트 주문 완료!';
        empty.style.cssText =
          'padding:8px 14px;border-radius:8px;background:rgba(22,163,74,0.92);color:#fff;font-weight:700;font-size:12px;';
        this.ordersBarEl.appendChild(empty);
      }
    }

    // Score card (`TEST` warning always visible)
    this.scoreCardEl.innerHTML = `
      <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:999px;background:#facc15;color:#713f12;font-weight:900;">◎</span>
      <div>
        <div id="story16-score-val" style="font-size:24px;font-weight:900;line-height:1;">${snap.score}</div>
        <div style="font-size:9.5px;color:#fde047;">${snap.isTestConfigOnly ? 'TEST 점수(산식 UNMEASURED)' : '외부 규칙 점수'}${snap.comboStreak > 1 ? ` · ${snap.comboStreak}x` : ''}</div>
      </div>
    `;

    // Timer card (`04:10` start, decrements before first delivery once PLAYING)
    const ratio = Math.max(0, Math.min(1, snap.remainingSeconds / 250));
    const barColor = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
    this.timerCardEl.innerHTML = `
      <div id="story16-timer-val" style="font-size:26px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums;">${snap.formattedTime}</div>
      <div style="margin-top:5px;height:6px;border-radius:999px;background:rgba(15,23,42,0.7);overflow:hidden;">
        <div style="width:${(ratio * 100).toFixed(1)}%;height:100%;background:${barColor};"></div>
      </div>
      <div style="margin-top:3px;font-size:9.5px;color:#cbd5e1;">${snap.phase === 'READY' ? 'READY 정지' : snap.phase === 'ENDED' ? '라운드 종료' : '진행 중 (첫 배식 전 감소)'}</div>
    `;

    // Highlight active stage button
    for (const btn of this.controlPanelEl.querySelectorAll<HTMLButtonElement>('button[data-stage-btn]')) {
      const active = btn.dataset.stageBtn === snap.stage;
      btn.style.background = active ? '#2563eb' : '#1e293b';
      btn.style.borderColor = active ? '#93c5fd' : 'rgba(148,163,184,0.45)';
    }

    const washBtn = document.getElementById('btn-story16-toggle-wash');
    if (washBtn) {
      washBtn.textContent = snap.plateReturnMode === 'dirty' ? '설거지 모드: ON' : '설거지 모드: OFF';
      washBtn.style.background = snap.plateReturnMode === 'dirty' ? '#0284c7' : '#1e293b';
    }

    const heldText = !snap.heldItem
      ? '없음'
      : snap.heldItem.kind === 'dirty_plate'
        ? '오염 접시 (싱크대 C 2타)'
        : snap.heldItem.kind === 'plate'
          ? `접시 [${snap.heldItem.ingredients.join('+') || '빈 접시'}]`
          : `${snap.heldItem.kind}:${snap.heldItem.ingredient}`;

    const otherChefs = Object.entries(snap.heldItemsByActor)
      .filter(([id]) => id !== snap.activeActorId)
      .map(([id, item]) => `${id} ${item ? (item.kind === 'plate' ? '접시' : item.kind === 'dirty_plate' ? '더러운 접시' : item.ingredient) : '빈손'}`)
      .join(' · ');
    this.statusLineEl.innerHTML = [
      `단계: <b>${snap.stage}</b> · 공존(샐러드+초밥): <b>${snap.hasUnfinishedSaladAndSushiCoexistence ? 'YES' : 'NO'}</b>`,
      `셰프: <b>${snap.activeActorId}</b> 조작 중 (V 교대)${otherChefs ? ` · 대기 ${otherChefs}` : ''}`,
      `손: ${heldText} · 규칙: ${snap.ruleModuleId} (콤보 ${snap.comboStreak} · 만료 ${snap.expiredOrderCount})`,
      `근접 작업대: ${nearestStation ? `${nearestStation.labelKo} (${nearestStation.stationId})` : '없음'}`,
      `안내: ${snap.lastActionMessage}`,
      `<span style="color:#94a3b8;">UNMEASURED: 추락시점·주문주기RNG·생선초밥·팁/배수/벌점</span>`
    ].join('<br>');
  }

  public setTouchSafeBottomMargin(bottomPx: number): void {
    const px = `${Math.max(14, Math.round(bottomPx))}px`;
    this.scoreCardEl.style.bottom = px;
    this.timerCardEl.style.bottom = px;
  }

  public syncDeviceControls(touchForceVisible: boolean, qualityTier: 'high' | 'low'): void {
    const touchBtn = document.getElementById('btn-story16-toggle-touch');
    if (touchBtn) {
      touchBtn.textContent = touchForceVisible ? '터치패드: ON' : '터치패드: AUTO';
      touchBtn.style.background = touchForceVisible ? '#0284c7' : '#1e293b';
    }
    const qualBtn = document.getElementById('btn-story16-toggle-quality');
    if (qualBtn) {
      qualBtn.textContent = qualityTier === 'low' ? '화질: LOW' : '화질: HIGH';
      qualBtn.style.background = qualityTier === 'low' ? '#b45309' : '#1e293b';
    }
  }

  public dispose(): void {
    this.root.remove();
  }
}
