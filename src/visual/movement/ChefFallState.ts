export type ChefFallPhase = 'grounded' | 'falling' | 'awaiting_respawn' | 'recovering';
export type ChefFallHazardKind = 'void' | 'water';

export interface ChefFallPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface ChefFallVelocityXZ {
  readonly x: number;
  readonly z: number;
}

export interface ChefFallConfig {
  readonly gravity: number;
  readonly killPlaneY: number;
  readonly waterDisappearanceDepth: number;
  readonly horizontalDriftSeconds: number;
  readonly respawnDelaySeconds: number;
  readonly recoverySeconds: number;
  readonly recoveringCanMove: boolean;
  readonly recoveringCanInteract: boolean;
}

export interface ChefFallStartEvent {
  readonly sequence: number;
  readonly hazardKind: ChefFallHazardKind;
  readonly pose: ChefFallPose;
  readonly velocityXZ: ChefFallVelocityXZ;
}

export interface ChefFallSnapshot {
  readonly phase: ChefFallPhase;
  readonly pose: ChefFallPose;
  readonly hazardKind: ChefFallHazardKind | null;
  readonly visible: boolean;
  readonly canMove: boolean;
  readonly canInteract: boolean;
  readonly fallElapsedSeconds: number;
  readonly phaseElapsedSeconds: number;
  readonly respawnDelayRemainingSeconds: number;
  readonly respawnReady: boolean;
  readonly recoveryProgress: number;
  readonly pendingFallStartEventCount: number;
}

/** Explicit playable tuning only; original fall and respawn timings are unmeasured. */
export const CHEF_FALL_CONFIG_DEV: ChefFallConfig = {
  gravity: 18,
  killPlaneY: -2.4,
  waterDisappearanceDepth: 0.7,
  horizontalDriftSeconds: 0.18,
  respawnDelaySeconds: 1.25,
  recoverySeconds: 0.65,
  recoveringCanMove: false,
  recoveringCanInteract: false
};

const DEFAULT_POSE: ChefFallPose = { x: 0, y: 0, z: 0, yaw: 0 };

function assertPose(pose: ChefFallPose): void {
  if (
    !Number.isFinite(pose.x) ||
    !Number.isFinite(pose.y) ||
    !Number.isFinite(pose.z) ||
    !Number.isFinite(pose.yaw)
  ) {
    throw new RangeError('Chef fall pose must have finite x, y, z, and yaw.');
  }
}

function copyPose(pose: ChefFallPose): ChefFallPose {
  return { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw };
}

function copyConfig(config: ChefFallConfig): ChefFallConfig {
  if (
    !Number.isFinite(config.gravity) ||
    config.gravity <= 0 ||
    !Number.isFinite(config.killPlaneY) ||
    !Number.isFinite(config.waterDisappearanceDepth) ||
    config.waterDisappearanceDepth < 0 ||
    !Number.isFinite(config.horizontalDriftSeconds) ||
    config.horizontalDriftSeconds < 0 ||
    !Number.isFinite(config.respawnDelaySeconds) ||
    config.respawnDelaySeconds < 0 ||
    !Number.isFinite(config.recoverySeconds) ||
    config.recoverySeconds <= 0 ||
    typeof config.recoveringCanMove !== 'boolean' ||
    typeof config.recoveringCanInteract !== 'boolean'
  ) {
    throw new RangeError('Chef fall config requires finite values, positive gravity/recovery, and non-negative durations/depth.');
  }
  return { ...config };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Per-chef fall lifecycle. It never owns inventory or chooses a spawn; the host consumes
 * fall-start events and supplies a legal, unoccupied pose when respawnReady becomes true.
 */
export class ChefFallState {
  private readonly config: ChefFallConfig;
  private readonly initialPose: ChefFallPose;
  private phase: ChefFallPhase = 'grounded';
  private pose: ChefFallPose;
  private hazardKind: ChefFallHazardKind | null = null;
  private fallStartPose: ChefFallPose;
  private fallVelocityXZ: ChefFallVelocityXZ = { x: 0, z: 0 };
  private fallTargetY = 0;
  private fallDurationSeconds = 0;
  private fallElapsedSeconds = 0;
  private respawnWaitSeconds = 0;
  private recoveryElapsedSeconds = 0;
  private respawnReady = false;
  private fallSequence = 0;
  private readonly fallStartEvents: ChefFallStartEvent[] = [];

  constructor(config: ChefFallConfig = CHEF_FALL_CONFIG_DEV, initialPose: ChefFallPose = DEFAULT_POSE) {
    this.config = copyConfig(config);
    assertPose(initialPose);
    this.initialPose = copyPose(initialPose);
    this.pose = copyPose(initialPose);
    this.fallStartPose = copyPose(initialPose);
  }

  public beginFall(
    pose: ChefFallPose,
    velocityXZ: ChefFallVelocityXZ,
    hazardKind: ChefFallHazardKind
  ): boolean {
    if (this.phase !== 'grounded') return false;
    assertPose(pose);
    if (!Number.isFinite(velocityXZ.x) || !Number.isFinite(velocityXZ.z)) {
      throw new RangeError('Chef fall velocity must have finite x and z.');
    }
    if (hazardKind !== 'void' && hazardKind !== 'water') {
      throw new TypeError('Chef fall hazard must be "void" or "water".');
    }

    const fallTargetY = hazardKind === 'water'
      ? this.config.killPlaneY - this.config.waterDisappearanceDepth
      : this.config.killPlaneY;
    const distance = Math.max(0, pose.y - fallTargetY);
    const fallDurationSeconds = Math.sqrt((2 * distance) / this.config.gravity);
    const maxDriftSeconds = Math.min(fallDurationSeconds, this.config.horizontalDriftSeconds);
    if (
      !Number.isFinite(fallDurationSeconds) ||
      !Number.isFinite(pose.x + velocityXZ.x * maxDriftSeconds) ||
      !Number.isFinite(pose.z + velocityXZ.z * maxDriftSeconds)
    ) {
      throw new RangeError('Chef fall trajectory exceeds finite simulation coordinates.');
    }

    this.phase = 'falling';
    this.pose = copyPose(pose);
    this.fallStartPose = copyPose(pose);
    this.fallVelocityXZ = { x: velocityXZ.x, z: velocityXZ.z };
    this.fallTargetY = fallTargetY;
    this.fallDurationSeconds = fallDurationSeconds;
    this.fallElapsedSeconds = 0;
    this.respawnWaitSeconds = 0;
    this.recoveryElapsedSeconds = 0;
    this.respawnReady = false;
    this.hazardKind = hazardKind;
    this.fallSequence += 1;
    this.fallStartEvents.push({
      sequence: this.fallSequence,
      hazardKind,
      pose: copyPose(pose),
      velocityXZ: { x: velocityXZ.x, z: velocityXZ.z }
    });
    return true;
  }

  /** Drain one buffered fall event; each accepted beginFall produces exactly one event. */
  public consumeFallStartEvent(): ChefFallStartEvent | null {
    const event = this.fallStartEvents.shift();
    return event
      ? {
          ...event,
          pose: copyPose(event.pose),
          velocityXZ: { x: event.velocityXZ.x, z: event.velocityXZ.z }
        }
      : null;
  }

  /** Advance simulation time; dt=0 pauses, while negative or non-finite deltas are rejected. */
  public advance(dtSeconds: number): ChefFallSnapshot {
    if (!Number.isFinite(dtSeconds) || dtSeconds < 0) {
      throw new RangeError('Chef fall dt must be finite and non-negative.');
    }
    if (dtSeconds === 0) return this.getSnapshot();

    if (this.phase === 'falling') {
      const fallRemaining = Math.max(0, this.fallDurationSeconds - this.fallElapsedSeconds);
      const fallStep = Math.min(dtSeconds, fallRemaining);
      this.fallElapsedSeconds += fallStep;
      this.updateFallPose();
      if (fallStep >= fallRemaining) {
        this.phase = 'awaiting_respawn';
        this.respawnWaitSeconds = 0;
        this.advanceRespawnWait(dtSeconds - fallStep);
      }
    } else if (this.phase === 'awaiting_respawn') {
      this.advanceRespawnWait(dtSeconds);
    } else if (this.phase === 'recovering') {
      const recoveryRemaining = Math.max(0, this.config.recoverySeconds - this.recoveryElapsedSeconds);
      this.recoveryElapsedSeconds += Math.min(dtSeconds, recoveryRemaining);
      if (this.recoveryElapsedSeconds >= this.config.recoverySeconds) {
        this.phase = 'grounded';
        this.recoveryElapsedSeconds = 0;
        this.fallElapsedSeconds = 0;
        this.hazardKind = null;
      }
    }
    return this.getSnapshot();
  }

  /** Accept only after the delay; the caller owns spawn selection and occupancy resolution. */
  public acceptRespawn(pose: ChefFallPose): boolean {
    assertPose(pose);
    if (this.phase !== 'awaiting_respawn' || !this.respawnReady) return false;
    this.pose = copyPose(pose);
    this.phase = 'recovering';
    this.recoveryElapsedSeconds = 0;
    this.respawnWaitSeconds = 0;
    this.respawnReady = false;
    return true;
  }

  public reset(initialPose?: ChefFallPose): void {
    const pose = initialPose ?? this.initialPose;
    assertPose(pose);
    this.phase = 'grounded';
    this.pose = copyPose(pose);
    this.fallStartPose = copyPose(pose);
    this.fallVelocityXZ = { x: 0, z: 0 };
    this.fallTargetY = 0;
    this.fallDurationSeconds = 0;
    this.fallElapsedSeconds = 0;
    this.respawnWaitSeconds = 0;
    this.recoveryElapsedSeconds = 0;
    this.respawnReady = false;
    this.hazardKind = null;
    this.fallStartEvents.length = 0;
    this.fallSequence = 0;
  }

  public getSnapshot(): ChefFallSnapshot {
    const phaseElapsedSeconds = this.phase === 'falling'
      ? this.fallElapsedSeconds
      : this.phase === 'awaiting_respawn'
        ? this.respawnWaitSeconds
        : this.phase === 'recovering'
          ? this.recoveryElapsedSeconds
          : 0;
    return {
      phase: this.phase,
      pose: copyPose(this.pose),
      hazardKind: this.hazardKind,
      visible: this.phase !== 'awaiting_respawn',
      canMove: this.phase === 'grounded' || (this.phase === 'recovering' && this.config.recoveringCanMove),
      canInteract:
        this.phase === 'grounded' || (this.phase === 'recovering' && this.config.recoveringCanInteract),
      fallElapsedSeconds: this.fallElapsedSeconds,
      phaseElapsedSeconds,
      respawnDelayRemainingSeconds:
        this.phase === 'awaiting_respawn'
          ? Math.max(0, this.config.respawnDelaySeconds - this.respawnWaitSeconds)
          : 0,
      respawnReady: this.phase === 'awaiting_respawn' && this.respawnReady,
      recoveryProgress:
        this.phase === 'recovering'
          ? clamp01(this.recoveryElapsedSeconds / this.config.recoverySeconds)
          : 0,
      pendingFallStartEventCount: this.fallStartEvents.length
    };
  }

  private updateFallPose(): void {
    const driftTime = Math.min(this.fallElapsedSeconds, this.config.horizontalDriftSeconds);
    const fraction = this.fallDurationSeconds > 0
      ? clamp01(this.fallElapsedSeconds / this.fallDurationSeconds)
      : 0;
    this.pose = {
      x: this.fallStartPose.x + this.fallVelocityXZ.x * driftTime,
      y: this.fallStartPose.y + (this.fallTargetY - this.fallStartPose.y) * fraction * fraction,
      z: this.fallStartPose.z + this.fallVelocityXZ.z * driftTime,
      yaw: this.fallStartPose.yaw
    };
  }

  private advanceRespawnWait(dtSeconds: number): void {
    this.respawnWaitSeconds = Math.min(
      this.config.respawnDelaySeconds,
      this.respawnWaitSeconds + dtSeconds
    );
    if (this.respawnWaitSeconds >= this.config.respawnDelaySeconds) {
      this.respawnReady = true;
    }
  }
}
