import * as THREE from 'three';
import type { ISceneHost } from '../contracts-bridge';

export type HostFrameTickCallback = (rawDtSec: number, nowMs: number) => void;

/**
 * Owns the SINGLE `requestAnimationFrame` loop in the entire browser runtime (Card T05, Appendix E6).
 * All subsystems are stepped synchronously inside `onTick` in the prescribed 7-stage order.
 */
export class SceneHost implements ISceneHost {
  public readonly renderer: THREE.WebGLRenderer;

  private rafId: number | null = null;
  private running = false;
  private lastTimestampMs: number | null = null;
  private disposed = false;

  private onChefCountChange?: (count: 1 | 4) => void;

  constructor(
    container: HTMLElement,
    private readonly onTick: HostFrameTickCallback,
    private readonly onResize: (widthCssPx: number, heightCssPx: number) => void,
    private readonly onDisposeSubsystems?: () => void
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(
      Math.max(1, container.clientWidth || 1280),
      Math.max(1, container.clientHeight || 720),
      true
    );
    container.appendChild(this.renderer.domElement);
  }

  public bindChefCountHandler(fn: (count: 1 | 4) => void): void {
    this.onChefCountChange = fn;
  }

  public start(): void {
    if (this.disposed || this.running) return;
    this.running = true;
    this.lastTimestampMs = null;
    this.rafId = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTimestampMs = null;
  }

  public resize(widthCssPx: number, heightCssPx: number): void {
    if (this.disposed) return;
    const w = Math.max(1, widthCssPx);
    const h = Math.max(1, heightCssPx);
    this.renderer.setSize(w, h, true);
    this.onResize(w, h);
  }

  public setChefCount(count: 1 | 4): void {
    if (this.onChefCountChange) {
      this.onChefCountChange(count);
    }
  }

  /**
   * Idempotent disposal safe on repeated calls (Appendix E9, V12).
   */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();

    if (this.onDisposeSubsystems) {
      this.onDisposeSubsystems();
    }

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }

  private readonly loop = (nowMs: number): void => {
    if (!this.running || this.disposed) return;
    const rawDtSec =
      this.lastTimestampMs === null ? 1 / 60 : Math.max(0, (nowMs - this.lastTimestampMs) / 1000);
    this.lastTimestampMs = nowMs;

    this.onTick(rawDtSec, nowMs);

    if (this.running && !this.disposed) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };
}
