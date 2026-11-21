import {
  BASE_22_INGREDIENTS,
  DISPENSER_MODIFIER_LABELS,
  DLC_31_INGREDIENTS
} from './kitchen-catalog-data';
import {
  KITCHEN34_COURSE_PRESETS,
  type Kitchen34CoursePresetId,
  type Kitchen34PlaySnapshot
} from './Kitchen34PlayController';

export interface FubukiPanelCallbacks {
  readonly onToggleKitchen34Mode: (enabled: boolean) => Promise<void> | void;
  readonly onSelectCourse: (courseId: Kitchen34CoursePresetId) => void;
  readonly onSelectCrate1Ingredient: (ingredientId: string) => void;
  readonly onChangeCarrySocketOffset: (offsetY: number) => void;
  readonly onRunFullQaReport: () => Promise<unknown> | unknown;
}

/**
 * W-Stage 3C: Collapsible inspection & socket calibration overlay for Fubuki (`R/C` & QA Lead).
 * Positioned at `bottom: 76px; left: 14px;` so Story 1-6 order cards, score, timer, and top-right HUD stay unobstructed.
 */
export class FubukiVerificationPanel {
  private readonly root: HTMLDivElement;
  private readonly toggleBtn: HTMLButtonElement;
  private readonly panelEl: HTMLDivElement;
  private readonly modeBtn: HTMLButtonElement;
  private readonly courseSelect: HTMLSelectElement;
  private readonly crateIngSelect: HTMLSelectElement;
  private readonly offsetSlider: HTMLInputElement;
  private readonly offsetNumber: HTMLInputElement;
  private readonly anchorReadoutEl: HTMLDivElement;
  private readonly liveStatusEl: HTMLDivElement;
  private readonly qaBtn: HTMLButtonElement;
  private readonly qaOutputEl: HTMLPreElement;

  private expanded = false;
  private kitchen34Enabled = false;

  constructor(
    container: HTMLElement,
    private readonly cb: FubukiPanelCallbacks
  ) {
    this.root = document.createElement('div');
    this.root.id = 'fubuki-panel-root';
    this.root.style.cssText = `
      position: fixed;
      bottom: 76px;
      left: 14px;
      z-index: 46;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      pointer-events: none;
    `;

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.id = 'btn-fubuki-panel-toggle';
    this.toggleBtn.textContent = '후부키 검수·34종 주방 패널';
    this.toggleBtn.style.cssText = `
      pointer-events: auto;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid #38bdf8;
      background: rgba(15, 23, 42, 0.92);
      color: #e0f2fe;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
    `;
    this.toggleBtn.addEventListener('click', () => {
      this.setExpanded(!this.expanded);
    });

    this.panelEl = document.createElement('div');
    this.panelEl.id = 'fubuki-verify-panel';
    this.panelEl.style.cssText = `
      pointer-events: auto;
      display: none;
      width: 344px;
      max-height: 410px;
      overflow-y: auto;
      padding: 8px;
      border-radius: 10px;
      border: 1px solid #38bdf8;
      background: rgba(15, 23, 42, 0.95);
      color: #f8fafc;
      font-size: 11px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
      gap: 6px;
      flex-direction: column;
    `;

    const title = document.createElement('div');
    title.style.cssText = 'font-weight: 800; color: #7dd3fc; font-size: 12px;';
    title.textContent = '후부키 QA 검수 · 본편 34종 주방 & 소켓 보정';

    this.modeBtn = document.createElement('button');
    this.modeBtn.id = 'btn-kitchen34-toggle-mode';
    this.modeBtn.textContent = '모드 전환: 현재 Story 1-6 -> 34종 주방 열기';
    this.modeBtn.style.cssText = `
      width: 100%;
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid #34d399;
      background: #065f46;
      color: #ffffff;
      font-weight: 700;
      font-size: 11px;
      cursor: pointer;
    `;
    this.modeBtn.addEventListener('click', () => {
      void this.cb.onToggleKitchen34Mode(!this.kitchen34Enabled);
    });

    const courseRow = document.createElement('div');
    courseRow.style.cssText = 'display: flex; flex-direction: column; gap: 3px;';
    const courseLabel = document.createElement('label');
    courseLabel.htmlFor = 'select-kitchen34-course';
    courseLabel.textContent = '레시피 코스 프리셋 (본편 34종 · DLC 기구 후보)';
    courseLabel.style.cssText = 'color: #cbd5e1; font-weight: 700;';
    this.courseSelect = document.createElement('select');
    this.courseSelect.id = 'select-kitchen34-course';
    this.courseSelect.style.cssText = `
      width: 100%; padding: 4px 6px; border-radius: 6px;
      background: #1e293b; color: #f8fafc; border: 1px solid #475569; font-size: 11px;
    `;
    for (const preset of Object.values(KITCHEN34_COURSE_PRESETS)) {
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = `${preset.labelKo} (${preset.recipeIds.length}종)`;
      this.courseSelect.appendChild(opt);
    }
    this.courseSelect.addEventListener('change', () => {
      this.cb.onSelectCourse(this.courseSelect.value as Kitchen34CoursePresetId);
    });
    courseRow.append(courseLabel, this.courseSelect);

    const crateRow = document.createElement('div');
    crateRow.style.cssText = 'display: flex; flex-direction: column; gap: 3px;';
    const crateLabel = document.createElement('label');
    crateLabel.htmlFor = 'select-kitchen34-crate-ing';
    crateLabel.textContent = `서쪽 상자 1번(k34_crate_1) 재료 선택 (본편 ${BASE_22_INGREDIENTS.length} + DLC ${DLC_31_INGREDIENTS.length}종)`;
    crateLabel.style.cssText = 'color: #cbd5e1; font-weight: 700;';
    this.crateIngSelect = document.createElement('select');
    this.crateIngSelect.id = 'select-kitchen34-crate-ing';
    this.crateIngSelect.style.cssText = `
      width: 100%; padding: 4px 6px; border-radius: 6px;
      background: #1e293b; color: #f8fafc; border: 1px solid #475569; font-size: 11px;
    `;
    for (const [groupLabel, items] of [
      [`본편 ${BASE_22_INGREDIENTS.length}종`, BASE_22_INGREDIENTS],
      [`DLC·계절 ${DLC_31_INGREDIENTS.length}종`, DLC_31_INGREDIENTS]
    ] as const) {
      const group = document.createElement('optgroup');
      group.label = groupLabel;
      for (const ing of items) {
        const opt = document.createElement('option');
        opt.value = ing.id;
        opt.textContent = `${ing.labelKo} (${ing.id})`;
        group.appendChild(opt);
      }
      this.crateIngSelect.appendChild(group);
    }
    this.crateIngSelect.addEventListener('change', () => {
      this.cb.onSelectCrate1Ingredient(this.crateIngSelect.value);
    });
    crateRow.append(crateLabel, this.crateIngSelect);

    const offsetRow = document.createElement('div');
    offsetRow.style.cssText =
      'display: flex; flex-direction: column; gap: 4px; background: rgba(30,41,59,0.85); padding: 7px; border-radius: 6px; border: 1px solid #334155;';
    const offsetHeader = document.createElement('div');
    offsetHeader.textContent = 'C/T08 carry_socket 수직 ΔY 보정 (u) · ΔZ=0.082u (3D=0.292u)';
    offsetHeader.style.cssText = 'color: #fde68a; font-weight: 700;';

    const offsetInputs = document.createElement('div');
    offsetInputs.style.cssText = 'display: flex; align-items: center; gap: 6px;';
    this.offsetSlider = document.createElement('input');
    this.offsetSlider.id = 'input-fubuki-carry-offset';
    this.offsetSlider.type = 'range';
    this.offsetSlider.min = '-0.10';
    this.offsetSlider.max = '0.50';
    this.offsetSlider.step = '0.002';
    this.offsetSlider.value = '0.280';
    this.offsetSlider.style.cssText = 'flex: 1;';

    this.offsetNumber = document.createElement('input');
    this.offsetNumber.id = 'input-fubuki-carry-offset-num';
    this.offsetNumber.type = 'number';
    this.offsetNumber.min = '-0.10';
    this.offsetNumber.max = '0.50';
    this.offsetNumber.step = '0.002';
    this.offsetNumber.value = '0.280';
    this.offsetNumber.style.cssText =
      'width: 66px; background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 4px; padding: 2px 4px; font-size: 11px;';

    const handleOffset = (raw: string) => {
      const val = Number(raw);
      if (Number.isFinite(val)) {
        this.offsetSlider.value = String(val);
        this.offsetNumber.value = val.toFixed(3);
        this.updateAnchorReadout(val, 0.082);
        this.cb.onChangeCarrySocketOffset(val);
      }
    };
    this.offsetSlider.addEventListener('input', () => handleOffset(this.offsetSlider.value));
    this.offsetNumber.addEventListener('change', () => handleOffset(this.offsetNumber.value));
    offsetInputs.append(this.offsetSlider, this.offsetNumber);

    this.anchorReadoutEl = document.createElement('div');
    this.anchorReadoutEl.id = 'fubuki-anchor-readout';
    this.anchorReadoutEl.style.cssText = 'color: #a5f3fc; font-size: 10px;';
    this.updateAnchorReadout(0.28, 0.082);
    offsetRow.append(offsetHeader, offsetInputs, this.anchorReadoutEl);

    this.liveStatusEl = document.createElement('div');
    this.liveStatusEl.id = 'fubuki-k34-live-status';
    this.liveStatusEl.style.cssText =
      'background: rgba(15,23,42,0.85); border: 1px solid #334155; border-radius: 6px; padding: 6px; color: #cbd5e1; line-height: 1.45;';
    this.liveStatusEl.textContent = '34종 주방 비활성 상태 (모드 전환 버튼 또는 ?mode=kitchen34)';

    this.qaBtn = document.createElement('button');
    this.qaBtn.id = 'btn-fubuki-run-qa';
    this.qaBtn.textContent = 'QA 원클릭 리포트 (K052·J1~J5·Base34·DLC 기구11/재료31·R40 장부)';
    this.qaBtn.style.cssText = `
      width: 100%;
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid #38bdf8;
      background: #0369a1;
      color: #ffffff;
      font-weight: 700;
      font-size: 11px;
      cursor: pointer;
    `;
    this.qaBtn.addEventListener('click', () => {
      void this.triggerQaRun();
    });

    this.qaOutputEl = document.createElement('pre');
    this.qaOutputEl.id = 'fubuki-qa-output';
    this.qaOutputEl.style.cssText = `
      margin: 0;
      padding: 6px;
      border-radius: 6px;
      background: #020617;
      color: #86efac;
      font-size: 10px;
      max-height: 140px;
      overflow: auto;
      white-space: pre-wrap;
      word-break: break-all;
      display: none;
    `;

    this.panelEl.append(
      title,
      this.modeBtn,
      courseRow,
      crateRow,
      offsetRow,
      this.liveStatusEl,
      this.qaBtn,
      this.qaOutputEl
    );
    this.root.append(this.toggleBtn, this.panelEl);
    container.appendChild(this.root);
  }

  private updateAnchorReadout(offsetY: number, offsetZ = 0.082): void {
    const socketWorldY = 0.8 - offsetY;
    const gripAnchorY = -offsetY;
    const dist3d = Math.hypot(offsetY, offsetZ);
    this.anchorReadoutEl.textContent = `socketY:${socketWorldY.toFixed(3)}u ΔY:${offsetY.toFixed(3)}u ΔZ:${offsetZ.toFixed(3)}u (3D:${dist3d.toFixed(3)}u) grip.y:${gripAnchorY.toFixed(3)}u`;
  }

  public setExpanded(open: boolean): void {
    this.expanded = open;
    this.panelEl.style.display = open ? 'flex' : 'none';
  }

  public async triggerQaRun(): Promise<unknown> {
    const report = await this.cb.onRunFullQaReport();
    this.qaOutputEl.style.display = 'block';
    this.qaOutputEl.textContent = JSON.stringify(report, null, 2);
    return report;
  }

  public render(kitchen34Enabled: boolean, snap: Kitchen34PlaySnapshot | null): void {
    this.kitchen34Enabled = kitchen34Enabled;
    this.modeBtn.textContent = kitchen34Enabled
      ? '모드 전환: 34종 주방 활성 -> Story 1-6 복귀'
      : '모드 전환: Story 1-6 활성 -> 34종 주방 열기';
    this.modeBtn.style.background = kitchen34Enabled ? '#0f766e' : '#065f46';

    if (!kitchen34Enabled || !snap) {
      this.liveStatusEl.textContent =
        '현재 Story 1-6 모드 · 위 버튼 또는 ?mode=kitchen34 로 34종 주방 진입';
      return;
    }

    this.courseSelect.value = snap.activeCourseId;
    if (snap.crateIngredients.k34_crate_1) {
      this.crateIngSelect.value = snap.crateIngredients.k34_crate_1;
    }
    this.offsetSlider.value = String(snap.carrySocketOffsetY);
    this.offsetNumber.value = snap.carrySocketOffsetY.toFixed(3);
    this.updateAnchorReadout(snap.carrySocketOffsetY, snap.carrySocketOffsetZ);

    const heldText = snap.heldEntity
      ? `${snap.heldEntity.itemKey}(${snap.heldEntity.visualState5})`
      : '없음';
    const nearText = snap.nearestStation
      ? `${snap.nearestStation.labelKo} (${snap.nearestStation.stationId})`
      : '없음';
    const dlcText = snap.mountSummary.dlcLibraryAttached
      ? ` + DLC ${snap.mountSummary.matchedDlcStationTypes ?? 0}기구/${snap.mountSummary.matchedDlcPropTypes ?? 0}소품`
      : '';
    const orderList = snap.orders.map((o) => o.recipeId).join(', ') || '없음';
    const ing = snap.dlcIngredients;
    const dlcIngText = ing.attached
      ? `재료 GLB ${ing.rootsLoaded}/${ing.rootsExpected} 루트 (폴백 ${ing.rootsFallback} · 화면 절차 폴백 ${ing.liveProceduralDlcEntities})`
      : `재료 GLB 미연결 (DLC ${ing.idsExpected}종 절차 폴백)`;
    const anchorText = `기구 앵커 GLB ${snap.dlcAnchors.glbAnchorsBound} / 폴백 ${snap.dlcAnchors.fallbackAnchors}`;
    const machineText =
      snap.dispensers
        .map((d) => `${d.kind === 'sauce_dispenser' ? '소스' : '음료'}=${DISPENSER_MODIFIER_LABELS[d.selected]}(rev ${d.revision})`)
        .join(' · ') || '없음';
    this.liveStatusEl.innerHTML = [
      `<b>상태:</b> ${snap.profileNotice} · 마운트 ${snap.mountSummary.matchedStationTypes}조리대/${snap.mountSummary.matchedVesselTypes}용기${dlcText} (폴백 ${snap.mountSummary.proceduralFallbackCount})`,
      `<b>DLC:</b> ${dlcIngText} · ${anchorText}${snap.isDlcCourse ? ' · <b>DLC 후보 코스 · 시간·용량 미실측</b>' : ''}`,
      `<b>기계 선택:</b> ${machineText}`,
      `<b>셰프:</b> 활성 ${snap.activeChefId} (V 전환)${
        snap.backpack
          ? ` · 배낭 ${snap.backpack.ownerActorId} ${snap.backpack.ingredientId} ${snap.backpack.stock ?? '∞'}/${snap.backpack.capacity ?? '∞'} (다른 셰프가 마주 보고 Space)`
          : ''
      }`,
      ...(snap.campfire
        ? [
            `<b>모닥불:</b> 연료 ${snap.campfire.fuel.fuelUnits.toFixed(2)}/${snap.campfire.fuel.capacityUnits ?? '∞'} · ${
              snap.campfire.fuel.heatEnabled ? '점화' : '꺼짐(조리 진행 보존·정지)'
            } · 장작 손 ${snap.campfire.wood.heldItem ?? '없음'}${
              snap.campfire.wood.heldItem === 'wood_log'
                ? ` (손질 ${snap.campfire.wood.chopProgress}/${snap.campfire.wood.chopRequired})`
                : ''
            } · 공급대 Space→손질대 C→모닥불 Space (M-DLC-02 미측정 개발값)`
          ]
        : []),
      ...(snap.rotatingIsland
        ? [
            `<b>회전섬 (개발값·미실측):</b> ${
              snap.rotatingIsland.phase === 'turning'
                ? '회전 중'
                : snap.rotatingIsland.phase === 'waiting_return'
                  ? '복귀 대기'
                  : '대기'
            } · ${Math.round((snap.rotatingIsland.angleRadians * 180) / Math.PI)}° (${
              snap.rotatingIsland.halfTurns
            }반회전) · 버튼 Space 회전(반바퀴 ${snap.rotatingIsland.turnSecondsDev}초/복귀 ${
              snap.rotatingIsland.returnDelaySecondsDev ?? '수동'
            }초) · 믹서→팬(Space 붓기)→접시→배식`
          ]
        : []),
      ...(snap.shuttle
        ? [
            `<b>이동 발판 (Kevin 개발코스·미실측):</b> ${
              snap.shuttle.moving
                ? `${snap.shuttle.targetProgress >= 0.5 ? '남쪽 이동 중' : '북쪽 이동 중'}`
                : snap.shuttle.dock === 'from'
                  ? '북쪽 찜기 접안'
                  : snap.shuttle.dock === 'to'
                    ? '남쪽 믹서 접안'
                    : '정지'
            } (z ${snap.shuttle.z.toFixed(2)} · 속도 ${snap.shuttle.speedDev}u/s) · 북행벨트 ${
              snap.shuttle.beltNorthCount
            }개${snap.shuttle.beltNorthExitReady ? '(출구대기)' : ''} / 남행벨트 ${
              snap.shuttle.beltSouthCount
            }개${snap.shuttle.beltSouthExitReady ? '(출구대기)' : ''} · 레버 Space 왕복 · 도마 C→믹서→찜기(Space 붓기)→접시→배식`
          ]
        : []),
      `<b>용기 GLB:</b> ${
        snap.dlcVessels.availability
          ? `루트 ${snap.dlcVessels.availability.matchedVesselCount}/${snap.dlcVessels.availability.expectedVesselCount}`
          : '미연결'
      } · 컵 GLB ${snap.dlcVessels.liveGlb.cup}/폴백 ${snap.dlcVessels.liveFallback.cup} · 그릴 랙 GLB ${snap.dlcVessels.liveGlb.grill_rack}/폴백 ${snap.dlcVessels.liveFallback.grill_rack}`,
      `<b>그릴 풀무:</b> ${snap.grillHeat.bellowsHolderActorId ? '들고 있음' : '걸이'} · 작업 ${snap.grillHeat.bellowsActive ? '활성' : '비활성'} · 음식 ${snap.grillHeat.grillContainsFood ? '있음' : '없음'} · 가열 ×${snap.grillHeat.grillHeatRate.toFixed(2)} (M-DLC-01 미측정 개발값)`,
      `<b>손:</b> ${heldText} · <b>근접:</b> ${nearText}`,
      `<b>주문(${snap.orders.length}):</b> ${orderList}`,
      `<b>점수:</b> ${snap.scoreTotal} (연속 ${snap.combo.streak} · ×${snap.combo.multiplier}) · <b>안내:</b> ${snap.lastActionMessage}`
    ].join('<br>');
  }

  public dispose(): void {
    this.root.remove();
  }
}
