export interface IslandRotationSnapshot {
  readonly angleRadians: number;
  readonly phase: 'idle' | 'turning' | 'waiting_return';
  readonly halfTurns: number;
  readonly progress: number;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

const TAU = 2 * Math.PI;
const PI = Math.PI;

export class IslandRotationState {
  private readonly turnSeconds: number;
  private readonly returnDelaySeconds: number | null;
  private angle: number;
  private targetAngle: number;
  private halfTurns: number;
  private phase: 'idle' | 'turning' | 'waiting_return';
  private progress: number;
  private accumulated: number;
  private waitAccum: number;

  constructor(turnSeconds: number, returnDelaySeconds: number | null) {
    if (!Number.isFinite(turnSeconds) || turnSeconds <= 0) {
      throw new Error(`turnSeconds must be a finite positive number, got ${turnSeconds}`);
    }
    if (returnDelaySeconds !== null && (!Number.isFinite(returnDelaySeconds) || returnDelaySeconds < 0)) {
      throw new Error(`returnDelaySeconds must be null or a finite non-negative number, got ${returnDelaySeconds}`);
    }
    this.turnSeconds = turnSeconds;
    this.returnDelaySeconds = returnDelaySeconds;
    this.angle = 0;
    this.targetAngle = returnDelaySeconds !== null ? PI : 0;
    this.halfTurns = 0;
    this.phase = 'idle';
    this.progress = 0;
    this.accumulated = 0;
    this.waitAccum = 0;
  }

  requestTurn(): boolean {
    if (this.phase !== 'idle') return false;
    this.phase = 'turning';
    this.progress = 0;
    this.accumulated = 0;
    this.targetAngle = this.angle === 0 ? PI : TAU;
    return true;
  }

  update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    if (this.phase === 'idle') return;

    if (this.phase === 'turning') {
      this.accumulated += deltaSeconds;
      const rot = this.turnSeconds;
      while (this.accumulated >= rot) {
        this.accumulated -= rot;
        this.halfTurns += 1;
        this.angle = this.halfTurns % 2 === 0 ? 0 : PI;
        if (this.returnDelaySeconds !== null) {
          this.phase = 'waiting_return';
          this.waitAccum = this.accumulated;
          this.progress = 1;
          return;
        } else {
          this.phase = 'idle';
          this.progress = 0;
          this.targetAngle = this.angle === 0 ? PI : TAU;
          this.accumulated = 0;
          // fall through to continue processing same dt through next half-turn
        }
      }
      const t = this.accumulated / rot;
      const s = smoothstep(t);
      this.angle = this.targetAngle * s;
      this.progress = s;
    } else if (this.phase === 'waiting_return') {
      this.waitAccum += deltaSeconds;
      if (this.returnDelaySeconds !== null && this.waitAccum >= this.returnDelaySeconds) {
        this.waitAccum -= this.returnDelaySeconds;
        this.phase = 'turning';
        this.progress = 0;
        this.targetAngle = 2 * PI;
        // fall through to continue processing same dt through return half-turn
      } else {
        this.progress = 1;
      }
    }
    // Continue processing remaining dt in turning phase (return rotation or next rotation)
    if (this.phase === 'turning' && this.accumulated > 0) {
      const rot = this.turnSeconds;
      while (this.accumulated >= rot) {
        this.accumulated -= rot;
        this.halfTurns += 1;
        this.angle = this.halfTurns % 2 === 0 ? 0 : PI;
        if (this.returnDelaySeconds !== null) {
          this.phase = 'waiting_return';
          this.waitAccum = this.accumulated;
          this.progress = 1;
          return;
        } else {
          this.phase = 'idle';
          this.progress = 0;
          this.targetAngle = this.angle === 0 ? PI : TAU;
          this.accumulated = 0;
        }
      }
      if (this.phase === 'turning') {
        const t = this.accumulated / rot;
        const s = smoothstep(t);
        this.angle = this.targetAngle * s;
        this.progress = s;
      }
    }
  }

  getSnapshot(): IslandRotationSnapshot {
    return {
      angleRadians: this.angle,
      phase: this.phase,
      halfTurns: this.halfTurns,
      progress: this.progress,
    };
  }

  reset(): void {
    this.angle = 0;
    this.targetAngle = this.returnDelaySeconds !== null ? PI : 0;
    this.halfTurns = 0;
    this.phase = 'idle';
    this.progress = 0;
    this.accumulated = 0;
    this.waitAccum = 0;
  }
}
