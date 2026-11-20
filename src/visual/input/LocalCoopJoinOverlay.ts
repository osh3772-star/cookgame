import type { LocalCoopLayout, LocalCoopSlotStatus } from './LocalCoopInputRouter';

/**
 * Minimal local co-op join/status strip: which device drives P1/P2 and how to join.
 * Only the requested seats (2–4) are shown; no network or unrequested placeholders.
 */
export class LocalCoopJoinOverlay {
  private readonly root: HTMLDivElement;
  private lastText = '';
  private disposed = false;

  private readonly onWindowResize = (): void => {
    this.applyResponsiveLayout();
  };

  constructor(
    container: HTMLElement,
    private readonly layout: LocalCoopLayout,
    private readonly playerCount: number = 2
  ) {
    this.root = document.createElement('div');
    this.root.id = 'local-coop-status';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    this.root.style.cssText = `
      position: fixed;
      top: 146px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 45;
      box-sizing: border-box;
      width: max-content;
      max-width: calc(100vw - 24px);
      padding: 6px 12px;
      border-radius: 10px;
      border: 1px solid rgba(255, 210, 123, 0.45);
      background: rgba(28, 19, 14, 0.90);
      color: #fff4d6;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
      pointer-events: none;
      font: 600 11px/1.35 "Pretendard", "Malgun Gothic", "Segoe UI", system-ui, sans-serif;
      white-space: normal;
      word-break: keep-all;
      overflow-wrap: break-word;
      text-align: center;
    `;
    this.applyResponsiveLayout();
    window.addEventListener('resize', this.onWindowResize);
    container.appendChild(this.root);
  }

  private applyResponsiveLayout(): void {
    if (this.disposed) return;
    const width = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
    // Clear top-left order tickets and top-right pause/control bar on both mobile and desktop.
    this.root.style.top = width <= 640 ? '118px' : '146px';
    this.root.style.maxWidth = 'calc(100vw - 24px)';
  }

  /** `note` is an optional short notice (e.g. a mode where co-op is not available yet). */
  public render(slots: readonly LocalCoopSlotStatus[], note: string | null): void {
    const parts = slots.map((s) => {
      if (!s.device) {
        return `${s.slot}: ${this.layout === 'pad_pad' || s.slot !== 'P1' ? '게임패드 연결 후 아무 버튼' : '대기'}`;
      }
      if (s.device.kind === 'keyboard') return `${s.slot}: ${s.label ?? '키보드'}`;
      return `${s.slot}: 패드 ${s.device.index + 1}${s.connected ? '' : ' (연결 끊김 — 다시 연결하면 복귀)'}`;
    });
    const text = `${this.playerCount}인 협동 · ${parts.join(' · ')}${note ? ` · ${note}` : ''}`;
    if (text !== this.lastText) {
      this.lastText = text;
      this.root.textContent = text;
    }
  }

  public setVisible(visible: boolean): void {
    this.root.style.display = visible ? '' : 'none';
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('resize', this.onWindowResize);
    this.root.remove();
  }
}
