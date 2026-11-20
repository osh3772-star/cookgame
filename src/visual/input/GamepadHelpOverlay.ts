// 게임패드 연결 안내 오버레이. 인게임 HUD와 통일된 다크 우드·골드 톤 및 모바일/좁은 화면 안전 배치 적용.
export class GamepadHelpOverlay {
  private root: HTMLDivElement;
  private readonly messageEl: HTMLDivElement;
  private readonly deviceLabelEl: HTMLDivElement;
  private disposed = false;

  private readonly onWindowResize = (): void => {
    this.applyResponsiveLayout();
  };

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    this.root.style.cssText = `
      position: fixed;
      bottom: calc(84px + env(safe-area-inset-bottom, 0px));
      left: 50%;
      transform: translateX(-50%);
      box-sizing: border-box;
      width: max-content;
      max-width: calc(100vw - 24px);
      padding: 8px 14px;
      border-radius: 10px;
      border: 1px solid rgba(255, 210, 123, 0.42);
      font-family: "Pretendard", "Malgun Gothic", "Segoe UI", system-ui, -apple-system, sans-serif;
      background: rgba(28, 19, 14, 0.90);
      color: #fff4d6;
      pointer-events: none;
      z-index: 40;
      font-size: 12px;
      line-height: 1.4;
      text-align: center;
      white-space: normal;
      overflow-wrap: break-word;
      display: none;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
    `;

    this.messageEl = document.createElement('div');
    this.messageEl.style.cssText =
      'font-size: 12px; line-height: 1.4; display: block; white-space: normal; word-break: keep-all;';
    this.messageEl.textContent = this.getHelpMessage(false, false, false);

    this.deviceLabelEl = document.createElement('div');
    this.deviceLabelEl.style.cssText =
      'font-size: 10px; color: #bedce1; margin-top: 2px; display: block; white-space: normal; word-break: break-word;';

    this.root.append(this.messageEl, this.deviceLabelEl);
    this.applyResponsiveLayout();
    window.addEventListener('resize', this.onWindowResize);
    container.appendChild(this.root);
  }

  private applyResponsiveLayout(): void {
    if (this.disposed || !this.root) return;
    const width = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
    const height = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 720;
    const isPortraitOrMobile =
      width <= 640 ||
      height > width ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

    // Clear bottom score/timer cards and portrait touch controls on 390px mobile viewports.
    this.root.style.bottom = isPortraitOrMobile
      ? 'calc(252px + env(safe-area-inset-bottom, 0px))'
      : 'calc(84px + env(safe-area-inset-bottom, 0px))';
    this.root.style.maxWidth = 'calc(100vw - 24px)';
  }

  public update(
    connected: boolean,
    label: string | null,
    throwEnabled = false,
    pauseMode = false,
    resultMode = false
  ): void {
    if (this.disposed || !this.root) return;
    this.applyResponsiveLayout();
    this.messageEl.textContent = this.getHelpMessage(throwEnabled, pauseMode, resultMode);
    if (connected) {
      this.root.style.display = 'block';
      // 장치 이름은 텍스트 안전 대입(textContent)으로만 반영 (innerHTML 금지)
      this.deviceLabelEl.textContent = label ?? '';
      this.root.title = label ?? '';
    } else {
      this.root.style.display = 'none';
      this.deviceLabelEl.textContent = '';
      this.root.title = '';
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('resize', this.onWindowResize);
    const parent = this.root?.parentElement;
    if (parent) {
      parent.removeChild(this.root);
    }
    this.root = null as unknown as HTMLDivElement;
  }

  private getHelpMessage(throwEnabled: boolean, pauseMode: boolean, resultMode: boolean): string {
    if (pauseMode) return '게임패드 · 위/아래 선택 · A 결정 · B/Start 계속';
    if (resultMode) return '게임패드 · 방향 선택 · A 결정 · B 코스 선택 · Start 재도전';
    const throwHelp = throwEnabled ? ' · Y 재료 던지기' : '';
    return `게임패드 · A 집기/놓기 · X 작업 · LB 셰프 전환 · RT 대시${throwHelp} · Start 시작/일시정지`;
  }
}
