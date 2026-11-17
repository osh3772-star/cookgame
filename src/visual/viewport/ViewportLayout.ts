/**
 * Observes stage container resize and device orientation changes, driving synchronous
 * updates to SceneHost, KitchenCameraRig, and TouchPadOverlay (Card T26, V02, V11).
 */
export class ViewportLayout {
  private observer: ResizeObserver | null = null;
  private disposed = false;

  private readonly onWindowResize = (): void => {
    this.emitCurrentSize();
  };

  constructor(
    private readonly container: HTMLElement,
    private readonly onResizeCallback: (widthPx: number, heightPx: number) => void
  ) {
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        this.emitCurrentSize();
      });
      this.observer.observe(this.container);
    }
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
    this.emitCurrentSize();
  }

  public emitCurrentSize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth || 1280));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight || 720));
    this.onResizeCallback(w, h);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
  }
}
