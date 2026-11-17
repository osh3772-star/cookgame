import type { ClipName, QualityTier } from '../contracts-bridge';
import type { CameraPresetName } from '../camera/KitchenCameraRig';
import type { TelemetryStats } from '../host/QualityManager';

export interface DevPanelCallbacks {
  onPlayClip(clip: ClipName): void;
  onSetSpeed(speed: 0.25 | 0.5 | 1.0): void;
  onSetPaused(paused: boolean): void;
  onSetPreviewMode(enabled: boolean): void;
  onSeekPreview(timeSec: number): void;
  onRunSeekRoundtripCheck(): string;
  onToggleGizmos(visible: boolean): void;
  onToggleFx(enabled: boolean): void;
  onSetChefCount(count: 1 | 4): void;
  onRemoveFourthChefTest(): void;
  onRebuildSceneTest(): Promise<void>;
  onSetCameraPreset(preset: CameraPresetName): void;
  onToggleDebugOrbit(enabled: boolean): void;
  onSetQualityTier(tier: QualityTier): void;
  onToggleTouchControls(visible: boolean): void;
  onToggleGreyboxKitchen?(enabled: boolean): void;
  onSwitchAssetSet?(manifestUrl: string): Promise<string>;
  onRunG2Check?(): string;
  onRunG3Check?(): string;
}

const ALL_CLIPS: readonly ClipName[] = [
  'idle',
  'walk',
  'carry_idle',
  'carry_walk',
  'pickup',
  'putdown',
  'chop',
  'throw'
];

/**
 * Collapsible Developer Inspection Panel implementing exact B10.3 & T26 specifications
 * (clip playback, 0.25x/0.5x/1x speed, deterministic seek scrubber, socket gizmos, FX toggle,
 * 1/4 chefs, camera/viewport/quality checks, and live FPS/p95 telemetry).
 */
export class DevPanel {
  public readonly panelEl: HTMLDivElement;
  private readonly telemetryEl: HTMLPreElement;
  private readonly eventLogEl: HTMLDivElement;
  private readonly seekSlider: HTMLInputElement;
  private readonly seekLabel: HTMLSpanElement;
  private readonly verifyResultEl: HTMLDivElement;
  private visible = false;

  constructor(container: HTMLElement, private readonly cb: DevPanelCallbacks) {
    this.panelEl = document.createElement('div');
    this.panelEl.id = 'dev-inspection-panel';
    this.panelEl.style.cssText = `
      position: absolute;
      top: 56px;
      right: 12px;
      width: 318px;
      max-height: calc(100vh - 68px);
      overflow-y: auto;
      z-index: 30;
      padding: 12px;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.88);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #f8fafc;
      font-size: 12px;
      display: none;
      flex-direction: column;
      gap: 9px;
      pointer-events: auto;
    `;

    // Title row + Hide button
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:13px;';
    header.innerHTML = '<span>검수 · 개발 패널 (B10.3)</span>';
    const hideBtn = this.makeBtn('숨기기', () => this.setVisible(false));
    header.appendChild(hideBtn);
    this.panelEl.appendChild(header);

    // 1. Telemetry readout
    this.telemetryEl = document.createElement('pre');
    this.telemetryEl.style.cssText = `
      margin: 0;
      padding: 8px;
      border-radius: 8px;
      background: rgba(2, 6, 23, 0.72);
      color: #93c5fd;
      font-family: ui-monospace, Consolas, monospace;
      font-size: 11px;
      line-height: 1.4;
      white-space: pre-wrap;
    `;
    this.panelEl.appendChild(this.telemetryEl);

    // 2. Clip selector
    const clipRow = document.createElement('div');
    clipRow.style.cssText = 'display:flex;gap:6px;align-items:center;';
    const clipSelect = document.createElement('select');
    clipSelect.id = 'dev-clip-select';
    clipSelect.style.cssText = 'flex:1;padding:4px 6px;border-radius:6px;background:#1e293b;color:#fff;border:1px solid #475569;';
    for (const c of ALL_CLIPS) {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = `클립: ${c}`;
      clipSelect.appendChild(opt);
    }
    const playClipBtn = this.makeBtn('재생', () => {
      this.cb.onPlayClip(clipSelect.value as ClipName);
    });
    clipRow.append(clipSelect, playClipBtn);
    this.panelEl.appendChild(clipRow);

    // 3. Speed & Pause
    const speedRow = document.createElement('div');
    speedRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';
    let paused = false;
    const pauseBtn = this.makeBtn('일시정지', () => {
      paused = !paused;
      pauseBtn.textContent = paused ? '재개' : '일시정지';
      this.cb.onSetPaused(paused);
    });
    speedRow.append(
      this.makeBtn('0.25x', () => this.cb.onSetSpeed(0.25)),
      this.makeBtn('0.5x', () => this.cb.onSetSpeed(0.5)),
      this.makeBtn('1.0x', () => this.cb.onSetSpeed(1.0)),
      pauseBtn
    );
    this.panelEl.appendChild(speedRow);

    // 4. Deterministic Preview & Seek scrubber (E8 / V09)
    const seekBox = document.createElement('div');
    seekBox.style.cssText = 'padding:8px;border-radius:8px;background:rgba(30,41,59,0.65);display:flex;flex-direction:column;gap:6px;';
    const previewToggleRow = document.createElement('div');
    previewToggleRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    let previewOn = false;
    const previewBtn = this.makeBtn('시나리오 Seek 모드: OFF', () => {
      previewOn = !previewOn;
      previewBtn.textContent = previewOn ? '시나리오 Seek 모드: ON' : '시나리오 Seek 모드: OFF';
      this.cb.onSetPreviewMode(previewOn);
    });
    this.seekLabel = document.createElement('span');
    this.seekLabel.textContent = 't = 0.00s';
    previewToggleRow.append(previewBtn, this.seekLabel);

    this.seekSlider = document.createElement('input');
    this.seekSlider.id = 'dev-seek-slider';
    this.seekSlider.type = 'range';
    this.seekSlider.min = '0';
    this.seekSlider.max = '10';
    this.seekSlider.step = '0.02';
    this.seekSlider.value = '0';
    this.seekSlider.addEventListener('input', () => {
      const t = parseFloat(this.seekSlider.value);
      if (!previewOn) {
        previewOn = true;
        previewBtn.textContent = '시나리오 Seek 모드: ON';
        this.cb.onSetPreviewMode(true);
      }
      this.seekLabel.textContent = `t = ${t.toFixed(2)}s`;
      this.cb.onSeekPreview(t);
    });

    const roundtripBtn = this.makeBtn('0.8→0.2→0.8s 결정론 검증 (V09)', () => {
      if (!previewOn) {
        previewOn = true;
        previewBtn.textContent = '시나리오 Seek 모드: ON';
        this.cb.onSetPreviewMode(true);
      }
      const msg = this.cb.onRunSeekRoundtripCheck();
      this.verifyResultEl.textContent = msg;
    });
    this.verifyResultEl = document.createElement('div');
    this.verifyResultEl.style.cssText = 'font-size:11px;color:#86efac;';
    seekBox.append(previewToggleRow, this.seekSlider, roundtripBtn, this.verifyResultEl);
    this.panelEl.appendChild(seekBox);

    // 5. Chef 1/4, Remove-1 test, Rebuild-3x test
    const chefRow = document.createElement('div');
    chefRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';
    chefRow.append(
      this.makeBtn('셰프 1명', () => this.cb.onSetChefCount(1)),
      this.makeBtn('셰프 4명 (V08)', () => this.cb.onSetChefCount(4)),
      this.makeBtn('1명 해제확인 (T11)', () => this.cb.onRemoveFourthChefTest()),
      this.makeBtn('장면 재생성 (V12)', () => {
        void this.cb.onRebuildSceneTest();
      })
    );
    this.panelEl.appendChild(chefRow);

    // 6. Toggles: Socket Gizmos, FX, Touch UI, Camera, Quality
    const togglesRow = document.createElement('div');
    togglesRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';

    let gizmosOn = false;
    const gizmoBtn = this.makeBtn('소켓·기준점: OFF', () => {
      gizmosOn = !gizmosOn;
      gizmoBtn.textContent = gizmosOn ? '소켓·기준점: ON' : '소켓·기준점: OFF';
      this.cb.onToggleGizmos(gizmosOn);
    });

    let fxOn = true;
    const fxBtn = this.makeBtn('효과(FX): ON', () => {
      fxOn = !fxOn;
      fxBtn.textContent = fxOn ? '효과(FX): ON' : '효과(FX): OFF';
      this.cb.onToggleFx(fxOn);
    });

    let touchOn = false;
    const touchBtn = this.makeBtn('터치패드 표시', () => {
      touchOn = !touchOn;
      this.cb.onToggleTouchControls(touchOn);
    });

    let camPreset: CameraPresetName = 'ortho_default';
    const camBtn = this.makeBtn('카메라: 직교 50°', () => {
      camPreset = camPreset === 'ortho_default' ? 'persp_comparison_candidate' : 'ortho_default';
      camBtn.textContent = camPreset === 'ortho_default' ? '카메라: 직교 50°' : '카메라: 원근 28°';
      this.cb.onSetCameraPreset(camPreset);
    });

    let orbitOn = false;
    const orbitBtn = this.makeBtn('자유시점: OFF', () => {
      orbitOn = !orbitOn;
      orbitBtn.textContent = orbitOn ? '자유시점: ON' : '자유시점: OFF';
      this.cb.onToggleDebugOrbit(orbitOn);
    });

    let tier: QualityTier = 'high';
    const tierBtn = this.makeBtn('품질: High', () => {
      tier = tier === 'high' ? 'low' : 'high';
      tierBtn.textContent = tier === 'high' ? '품질: High' : '품질: Low';
      this.cb.onSetQualityTier(tier);
    });

    let greyboxOn = false;
    const greyBtn = this.makeBtn('주방: GLB', () => {
      greyboxOn = !greyboxOn;
      greyBtn.textContent = greyboxOn ? '주방: 회색(T07)' : '주방: GLB';
      this.cb.onToggleGreyboxKitchen?.(greyboxOn);
    });

    togglesRow.append(gizmoBtn, fxBtn, touchBtn, camBtn, orbitBtn, tierBtn, greyBtn);
    this.panelEl.appendChild(togglesRow);

    // 6b. Stage 2 Gate Checks & Live Asset-Set Switch
    if (this.cb.onSwitchAssetSet || this.cb.onRunG2Check || this.cb.onRunG3Check) {
      const stage2Row = document.createElement('div');
      stage2Row.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';
      let usingProxyOnly = false;
      if (this.cb.onSwitchAssetSet) {
        const switchBtn = this.makeBtn('세트전환 (Pilot↔Proxy)', async () => {
          usingProxyOnly = !usingProxyOnly;
          const targetUrl = usingProxyOnly
            ? '/assets/sets/proxy-v0.1/asset-set.json'
            : '/assets/sets/pilot-e-m-v0.1/asset-set.json';
          try {
            const loadedId = await this.cb.onSwitchAssetSet!(targetUrl);
            this.verifyResultEl.textContent = `세트 전환 완료: ${loadedId}`;
          } catch (err) {
            this.verifyResultEl.textContent = `세트 전환 오류: ${err instanceof Error ? err.message : String(err)}`;
          }
        });
        stage2Row.appendChild(switchBtn);
      }
      if (this.cb.onRunG2Check) {
        stage2Row.appendChild(
          this.makeBtn('G2 연속접촉 검증', () => {
            this.verifyResultEl.textContent = this.cb.onRunG2Check!();
          })
        );
      }
      if (this.cb.onRunG3Check) {
        stage2Row.appendChild(
          this.makeBtn('G3 통합후보 검증', () => {
            this.verifyResultEl.textContent = this.cb.onRunG3Check!();
          })
        );
      }
      this.panelEl.appendChild(stage2Row);
    }

    // 7. Recent Event Log
    this.eventLogEl = document.createElement('div');
    this.eventLogEl.style.cssText = `
      padding: 6px 8px;
      border-radius: 6px;
      background: rgba(2, 6, 23, 0.55);
      color: #cbd5e1;
      font-family: ui-monospace, Consolas, monospace;
      font-size: 10.5px;
      min-height: 36px;
    `;
    this.eventLogEl.textContent = '최근 이벤트: 대기 중';
    this.panelEl.appendChild(this.eventLogEl);

    container.appendChild(this.panelEl);
  }

  public toggleVisible(): void {
    this.setVisible(!this.visible);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.panelEl.style.display = visible ? 'flex' : 'none';
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public updateTelemetry(
    stats: TelemetryStats,
    extra: {
      assetSetId: string;
      isProxy: boolean;
      chefCount: number;
      viewportText: string;
      recentEvents: readonly string[];
    }
  ): void {
    if (!this.visible) return;
    this.telemetryEl.textContent = [
      `세트: ${extra.assetSetId} (${extra.isProxy ? 'PROXY 검증용' : 'FINAL'})`,
      `화면: ${extra.viewportText} | 셰프: ${extra.chefCount}명 | 품질: ${stats.tier}`,
      `FPS: ${stats.avgFps.toFixed(1)} | p95: ${stats.p95FrameMs.toFixed(2)} ms`,
      `DrawCalls: ${stats.drawCalls} | Tris: ${stats.triangles}`,
      `GPU Geom: ${stats.geometries} | Tex: ${stats.textures} | FX입자: ${stats.activeParticles}`
    ].join('\n');

    if (extra.recentEvents.length > 0) {
      this.eventLogEl.textContent = extra.recentEvents.slice(-3).join('\n');
    }
  }

  public dispose(): void {
    this.panelEl.remove();
  }

  private makeBtn(label: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.style.cssText = `
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.22);
      background: rgba(51, 65, 85, 0.85);
      color: #f8fafc;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    `;
    btn.addEventListener('click', onClick);
    return btn;
  }
}
