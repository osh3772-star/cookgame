// 게임패드 연결 안내 오버레이. Story16HudOverlay 스타일 재사용.
export class GamepadHelpOverlay {
  private readonly root: HTMLDivElement;
  private readonly messageEl: HTMLDivElement;
  private readonly deviceLabelEl: HTMLDivElement;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position: fixed; bottom: 76px; left: 50%; transform: translateX(-50%); max-width: calc(100vw - 24px); padding: 8px 14px; border-radius: 8px; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; background: rgba(30, 58, 95, 0.92); color: #ffffff; pointer-events: none; z-index: 40; font-size: 12px; line-height: 1.4; text-align: center; display: none; box-shadow: 0 6px 18px rgba(0,0,0,0.4);';

    this.messageEl = document.createElement('div');
    this.messageEl.style.cssText =
      'font-size: 12px; line-height: 1.4; display: block; word-break: keep-all;';
    this.messageEl.textContent = this.getHelpMessage(false, false, false);

    this.deviceLabelEl = document.createElement('div');
    this.deviceLabelEl.style.cssText =
      'font-size: 10px; color: #94a3b8; margin-top: 2px; display: block;';

    this.root.append(this.messageEl, this.deviceLabelEl);
    container.appendChild(this.root);
  }

  public update(
    connected: boolean,
    label: string | null,
    throwEnabled = false,
    pauseMode = false,
    resultMode = false
  ): void {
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
    const parent = this.root.parentElement;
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
