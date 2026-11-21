import * as THREE from 'three';
import type { IFxSystem, QualityTier } from '../contracts-bridge';
import { KitchenLighting } from '../lighting/KitchenLighting';

export interface TelemetryStats {
  readonly tier: QualityTier;
  readonly avgFps: number;
  readonly p95FrameMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly activeParticles: number;
}

/**
 * Quality tier controller & frame-time ring buffer computing real-time Avg FPS and p95 ms
 * (Cards T30/T31 support, Appendix B11).
 */
export class QualityManager {
  private tier: QualityTier = 'high';
  private readonly frameSamplesMs = new Float32Array(240);
  private sampleCount = 0;
  private sampleCursor = 0;
  private readonly sortScratch: number[] = [];

  public getTier(): QualityTier {
    return this.tier;
  }

  public applyTier(
    tier: QualityTier,
    renderer: THREE.WebGLRenderer | null,
    lighting: KitchenLighting,
    fxSystem: IFxSystem,
    devicePixelRatio = 1
  ): void {
    this.tier = tier;
    const maxDpr = tier === 'high' ? 2.0 : 1.25;
    if (renderer) {
      renderer.setPixelRatio(Math.min(Math.max(1, devicePixelRatio), maxDpr));
    }
    lighting.applyQualityTier(tier);
    fxSystem.setQualityTier(tier);
  }

  public recordFrameMs(frameMs: number): void {
    if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 1000) return;
    this.frameSamplesMs[this.sampleCursor] = frameMs;
    this.sampleCursor = (this.sampleCursor + 1) % this.frameSamplesMs.length;
    if (this.sampleCount < this.frameSamplesMs.length) {
      this.sampleCount += 1;
    }
  }

  public resetSamples(): void {
    this.sampleCount = 0;
    this.sampleCursor = 0;
  }

  public getTelemetry(
    renderer: THREE.WebGLRenderer | null,
    fxSystem: IFxSystem
  ): TelemetryStats {
    let avgFps = 0;
    let p95FrameMs = 0;

    if (this.sampleCount > 0) {
      this.sortScratch.length = 0;
      let sumMs = 0;
      for (let i = 0; i < this.sampleCount; i++) {
        const v = this.frameSamplesMs[i];
        sumMs += v;
        this.sortScratch.push(v);
      }
      const meanMs = sumMs / this.sampleCount;
      avgFps = meanMs > 1e-4 ? 1000 / meanMs : 0;
      this.sortScratch.sort((a, b) => a - b);
      const idx95 = Math.min(
        this.sortScratch.length - 1,
        Math.floor(this.sortScratch.length * 0.95)
      );
      p95FrameMs = this.sortScratch[idx95];
    }

    return {
      tier: this.tier,
      avgFps: Math.round(avgFps * 10) / 10,
      p95FrameMs: Math.round(p95FrameMs * 100) / 100,
      drawCalls: renderer ? renderer.info.render.calls : 0,
      triangles: renderer ? renderer.info.render.triangles : 0,
      geometries: renderer ? renderer.info.memory.geometries : 0,
      textures: renderer ? renderer.info.memory.textures : 0,
      activeParticles: fxSystem.getActiveParticleCount()
    };
  }
}
