/** Authored movement tuning; original dash duration, speed and cooldown remain unmeasured. */
export const CHEF_DASH_CONFIG_DEV = {
  durationSeconds: 0.18,
  cooldownSeconds: 0.7,
  speedMultiplier: 2.2
} as const;

export interface ChefDashConfig {
  readonly durationSeconds: number;
  readonly cooldownSeconds: number;
  readonly speedMultiplier: number;
}

export interface ChefDashFrame {
  readonly dashSeconds: number;
  readonly walkSeconds: number;
  readonly worldDirectionX: number;
  readonly worldDirectionZ: number;
  readonly speedMultiplier: number;
}

/** One instance per chef. Uses the host's simulation dt, so pause freezes all dash clocks. */
export class ChefDashState {
  private readonly config: ChefDashConfig;
  private remainingSeconds = 0;
  private cooldownRemainingSeconds = 0;
  private worldDirectionX = 0;
  private worldDirectionZ = 1;

  constructor(config: ChefDashConfig = CHEF_DASH_CONFIG_DEV) {
    if (!Number.isFinite(config.durationSeconds) || config.durationSeconds <= 0 ||
        !Number.isFinite(config.cooldownSeconds) || config.cooldownSeconds < config.durationSeconds ||
        !Number.isFinite(config.speedMultiplier) || config.speedMultiplier < 1 || config.speedMultiplier > 4) {
      throw new Error('Invalid chef dash tuning.');
    }
    this.config = { ...config };
  }

  /** +Z is chef forward. A fresh press locks the current direction for this short burst. */
  public start(yawRad: number): boolean {
    if (!Number.isFinite(yawRad) || this.cooldownRemainingSeconds > 0) return false;
    this.worldDirectionX = Math.sin(yawRad);
    this.worldDirectionZ = Math.cos(yawRad);
    this.remainingSeconds = this.config.durationSeconds;
    this.cooldownRemainingSeconds = this.config.cooldownSeconds;
    return true;
  }

  /** Apply the dash slice first, then ordinary input for the remaining slice of the SAME frame. */
  public advance(dtSeconds: number): ChefDashFrame {
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
    const dashSeconds = Math.min(this.remainingSeconds, dt);
    this.remainingSeconds = Math.max(0, this.remainingSeconds - dt);
    this.cooldownRemainingSeconds = Math.max(0, this.cooldownRemainingSeconds - dt);
    return {
      dashSeconds,
      walkSeconds: dt - dashSeconds,
      worldDirectionX: this.worldDirectionX,
      worldDirectionZ: this.worldDirectionZ,
      speedMultiplier: this.config.speedMultiplier
    };
  }

  /** Stop a burst on pause, cancellation or chef change; do not bypass its cooldown. */
  public cancel(): void {
    this.remainingSeconds = 0;
  }

  public reset(): void {
    this.remainingSeconds = 0;
    this.cooldownRemainingSeconds = 0;
  }
}
