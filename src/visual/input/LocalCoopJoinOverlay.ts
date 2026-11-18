import type { LocalCoopLayout, LocalCoopSlotStatus } from './LocalCoopInputRouter';

/**
 * Minimal local co-op join/status strip: which device drives P1/P2 and how to join.
 * Only the requested seats (2–4) are shown; no network or unrequested placeholders.
 */
export class LocalCoopJoinOverlay {
  private readonly root: HTMLDivElement;
  private lastText = '';

  constructor(
    container: HTMLElement,
    private readonly layout: LocalCoopLayout,
    private readonly playerCount: number = 2
  ) {
    this.root = document.createElement('div');
    this.root.id = 'local-coop-status';
    this.root.setAttribute('role', 'status');
    this.root.style.cssText = `
      position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 45;
      padding: 5px 10px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.45);
      background: rgba(15,23,42,0.85); color: #e2e8f0; pointer-events: none;
      font: 600 11px "Segoe UI", system-ui, sans-serif; white-space: nowrap;
    `;
    container.appendChild(this.root);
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
    this.root.remove();
  }
}
