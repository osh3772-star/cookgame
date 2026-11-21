// 주기 축 왕복 운동 상태. 1-5 도마 작업대와 배식 곤돌라 공용 DOM 없는 TS.
// from hold → to travel → to hold → from travel 반복.
export interface PeriodicAxisMotionConfig {
  readonly from: number;
  readonly to: number;
  readonly travelSeconds: number;
  readonly holdSeconds: number;
  readonly initialElapsedSeconds?: number;
}

export interface PeriodicAxisMotionSnapshot {
  readonly value: number;
  readonly progress: number;
  readonly phase: 'hold_from' | 'outbound' | 'hold_to' | 'inbound';
  readonly moving: boolean;
}

export class PeriodicAxisMotion {
  private readonly from: number;
  private readonly to: number;
  private readonly travelSeconds: number;
  private readonly holdSeconds: number;
  private readonly initialElapsedSeconds: number;
  private elapsedSeconds: number;
  private readonly cycleLength: number;

  constructor(config: PeriodicAxisMotionConfig) {
    if (!Number.isFinite(config.from)) {
      throw new Error('config.from must be finite');
    }
    if (!Number.isFinite(config.to)) {
      throw new Error('config.to must be finite');
    }
    if (!Number.isFinite(config.travelSeconds) || config.travelSeconds <= 0) {
      throw new Error('config.travelSeconds must be finite and > 0');
    }
    if (!Number.isFinite(config.holdSeconds) || config.holdSeconds < 0) {
      throw new Error('config.holdSeconds must be finite and >= 0');
    }

    const initialElapsed = config.initialElapsedSeconds ?? 0;
    if (!Number.isFinite(initialElapsed) || initialElapsed < 0) {
      throw new Error('config.initialElapsedSeconds must be finite and >= 0');
    }

    this.from = config.from;
    this.to = config.to;
    this.travelSeconds = config.travelSeconds;
    this.holdSeconds = config.holdSeconds;
    this.initialElapsedSeconds = initialElapsed;
    this.cycleLength = 2 * (config.travelSeconds + config.holdSeconds);

    this.elapsedSeconds = initialElapsed % this.cycleLength;
  }

  public update(dt: number): PeriodicAxisMotionSnapshot {
    if (!Number.isFinite(dt) || dt <= 0) {
      return this.getSnapshot();
    }

    // dt를 먼저 modulo 하여 overflow 방지, 큰 dt를 while 없이 처리
    const dtMod = dt % this.cycleLength;
    this.elapsedSeconds = (this.elapsedSeconds + dtMod) % this.cycleLength;

    return this.getSnapshot();
  }

  public getSnapshot(): PeriodicAxisMotionSnapshot {
    const elapsed = this.elapsedSeconds;

    let phase: 'hold_from' | 'outbound' | 'hold_to' | 'inbound';
    let value: number;
    let progress: number;
    let moving: boolean;

    if (elapsed < this.holdSeconds) {
      phase = 'hold_from';
      value = this.from;
      progress = 0;
      moving = false;
    } else if (elapsed < this.holdSeconds + this.travelSeconds) {
      phase = 'outbound';
      progress = (elapsed - this.holdSeconds) / this.travelSeconds;
      const t = progress;
      const smoothstep = t * t * (3 - 2 * t);
      value = this.from + (this.to - this.from) * smoothstep;
      moving = true;
    } else if (elapsed < this.holdSeconds + this.travelSeconds + this.holdSeconds) {
      phase = 'hold_to';
      value = this.to;
      progress = 1;
      moving = false;
    } else {
      phase = 'inbound';
      progress = (elapsed - (this.holdSeconds + this.travelSeconds + this.holdSeconds)) / this.travelSeconds;
      const t = progress;
      const smoothstep = t * t * (3 - 2 * t);
      value = this.to + (this.from - this.to) * smoothstep;
      moving = true;
    }

    return { value, progress, phase, moving };
  }

  public reset(): void {
    this.elapsedSeconds = this.initialElapsedSeconds % this.cycleLength;
  }
}
