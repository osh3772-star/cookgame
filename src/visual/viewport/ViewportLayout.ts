function pickPositive(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Observes stage container resize and device orientation changes, driving synchronous
 * updates to SceneHost, KitchenCameraRig, and TouchPadOverlay (Card T26, V02, V11).
 */
export class ViewportLayout {
  private observer: ResizeObserver | null = null;
  private visualViewport: VisualViewport | null = null;
  private orientationRafId: number | null = null;
  private lastWidthPx: number | null = null;
  private lastHeightPx: number | null = null;
  private disposed = false;

  private readonly onViewportResize = (): void => {
    this.emitSize(true);
  };

  private readonly onOrientationChange = (): void => {
    this.emitSize(true);
    this.cancelScheduledOrientationSync();
    if (typeof requestAnimationFrame === 'function') {
      this.orientationRafId = requestAnimationFrame(() => {
        this.orientationRafId = null;
        this.emitSize(true);
      });
    }
  };

  constructor(
    private readonly container: HTMLElement,
    private readonly onResizeCallback: (widthPx: number, heightPx: number) => void
  ) {
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        this.emitSize(true);
      });
      this.observer.observe(this.container);
    }
    window.addEventListener('resize', this.onViewportResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    const vv = window.visualViewport;
    if (vv && typeof vv.addEventListener === 'function') {
      this.visualViewport = vv;
      vv.addEventListener('resize', this.onViewportResize);
    }
    this.emitCurrentSize();
  }

  public emitCurrentSize(): void {
    this.emitSize(false);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelScheduledOrientationSync();
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    window.removeEventListener('resize', this.onViewportResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    if (this.visualViewport && typeof this.visualViewport.removeEventListener === 'function') {
      this.visualViewport.removeEventListener('resize', this.onViewportResize);
    }
    this.visualViewport = null;
  }

  private emitSize(dedupe: boolean): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const vv = window.visualViewport;
    const rawW =
      pickPositive(rect.width) ||
      pickPositive(vv?.width) ||
      pickPositive(window.innerWidth) ||
      1280;
    const rawH =
      pickPositive(rect.height) ||
      pickPositive(vv?.height) ||
      pickPositive(window.innerHeight) ||
      720;
    const w = Math.max(1, Math.round(rawW));
    const h = Math.max(1, Math.round(rawH));
    if (dedupe && w === this.lastWidthPx && h === this.lastHeightPx) {
      return;
    }
    this.lastWidthPx = w;
    this.lastHeightPx = h;
    this.onResizeCallback(w, h);
  }

  private cancelScheduledOrientationSync(): void {
    if (this.orientationRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.orientationRafId);
    }
    this.orientationRafId = null;
  }
}
