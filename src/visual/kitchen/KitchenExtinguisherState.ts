/**
 * Authored development state machine for the carryable Story 1-2 fire extinguisher tool.
 * Tracks single-instance ownership (`stand` | `actor_hand` | `station_slot` | `floor`), spray
 * hold/pulse activity tied to the host frame loop, and cumulative per-container suppression time.
 *
 * All timing, range, and facing thresholds are unmeasured `development-playable` (`_DEV`) values,
 * NOT retail Overcooked! 2 measurements.
 */

export type ExtinguisherOwnerState =
  | { readonly kind: 'stand'; readonly stationId: string; readonly x: number; readonly z: number }
  | { readonly kind: 'actor_hand'; readonly actorId: string }
  | { readonly kind: 'station_slot'; readonly stationId: string }
  | { readonly kind: 'floor'; readonly x: number; readonly z: number; readonly rotationY: number };

export type ExtinguisherEndReason =
  | 'work_released'
  | 'tool_placed'
  | 'chef_switched'
  | 'course_changed'
  | 'input_cancelled'
  | 'mode_changed'
  | 'disposed';

export interface ExtinguisherPolicy {
  readonly policyId: string;
  readonly profile: 'development-playable';
  readonly evidenceGrade: 'UNMEASURED';
  /** Reach in world units from chef/nozzle origin to the burning station center. */
  readonly sprayRangeDev: number;
  /** Minimum planar facing dot product `(dx*sin + dz*cos) / dist` to hit the target. */
  readonly minFacingDotDev: number;
  /** Cumulative spray seconds required to suppress one burning container. */
  readonly suppressRequiredSecDev: number;
  /** Duration sustained by one discrete chop/work press before needing hold or repeat. */
  readonly pressPulseSecDev: number;
}

export const DEVELOPMENT_EXTINGUISHER_POLICY: ExtinguisherPolicy = {
  policyId: 'dev.carry_extinguisher.v1',
  profile: 'development-playable',
  evidenceGrade: 'UNMEASURED',
  sprayRangeDev: 1.65,
  minFacingDotDev: 0.45,
  suppressRequiredSecDev: 1.1,
  pressPulseSecDev: 0.28,
};

export interface KitchenExtinguisherSnapshot {
  readonly entityId: 'extinguisher_1';
  readonly active: boolean;
  readonly owner: ExtinguisherOwnerState;
  readonly holderActorId: string | null;
  readonly spraying: boolean;
  readonly lastEndReason: ExtinguisherEndReason | null;
  readonly policy: ExtinguisherPolicy;
  /** Cumulative suppression progress in seconds keyed by ruined containerId. */
  readonly suppressionProgressSecByContainer: Readonly<Record<string, number>>;
}

export class KitchenExtinguisherState {
  private readonly entityId = 'extinguisher_1' as const;
  private readonly policy: ExtinguisherPolicy;
  private active = false;
  private homeStand: { readonly stationId: string; readonly x: number; readonly z: number } = {
    stationId: 's12_extinguisher_stand',
    x: -3.06,
    z: -2.72,
  };
  private owner: ExtinguisherOwnerState = {
    kind: 'stand',
    stationId: 's12_extinguisher_stand',
    x: -3.06,
    z: -2.72,
  };
  private spraying = false;
  private lastPulseAtSec: number | null = null;
  private lastEndReason: ExtinguisherEndReason | null = null;
  private readonly suppressionProgress = new Map<string, number>();

  constructor(policy: ExtinguisherPolicy = DEVELOPMENT_EXTINGUISHER_POLICY) {
    this.policy = policy;
  }

  public activate(standStationId: string, x: number, z: number): void {
    this.active = true;
    this.homeStand = { stationId: standStationId, x, z };
    this.owner = { kind: 'stand', stationId: standStationId, x, z };
    this.spraying = false;
    this.lastPulseAtSec = null;
    this.lastEndReason = null;
    this.suppressionProgress.clear();
  }

  public reset(reason: ExtinguisherEndReason = 'course_changed'): void {
    this.active = false;
    this.owner = {
      kind: 'stand',
      stationId: this.homeStand.stationId,
      x: this.homeStand.x,
      z: this.homeStand.z,
    };
    this.spraying = false;
    this.lastPulseAtSec = null;
    this.lastEndReason = reason;
    this.suppressionProgress.clear();
  }

  public isActive(): boolean {
    return this.active;
  }

  public getHolderActorId(): string | null {
    return this.active && this.owner.kind === 'actor_hand' ? this.owner.actorId : null;
  }

  public isOccupyingStation(stationId: string): boolean {
    return (
      this.active &&
      this.owner.kind === 'station_slot' &&
      this.owner.stationId === stationId
    );
  }

  public isOnStand(): boolean {
    return this.active && this.owner.kind === 'stand';
  }

  public getHomeStand(): { readonly stationId: string; readonly x: number; readonly z: number } {
    return this.homeStand;
  }

  public getPolicy(): ExtinguisherPolicy {
    return this.policy;
  }

  public getOwner(): ExtinguisherOwnerState {
    return this.owner;
  }

  public isSpraying(): boolean {
    return this.active && this.spraying && this.owner.kind === 'actor_hand';
  }

  public pickUp(actorId: string): boolean {
    if (!this.active || this.owner.kind === 'actor_hand') {
      return false;
    }
    this.owner = { kind: 'actor_hand', actorId };
    this.spraying = false;
    this.lastPulseAtSec = null;
    return true;
  }

  public placeOnStand(): boolean {
    if (!this.active || this.owner.kind !== 'actor_hand') {
      return false;
    }
    this.endSpray('tool_placed');
    this.owner = {
      kind: 'stand',
      stationId: this.homeStand.stationId,
      x: this.homeStand.x,
      z: this.homeStand.z,
    };
    return true;
  }

  public placeOnStation(stationId: string): boolean {
    if (!this.active || this.owner.kind !== 'actor_hand') {
      return false;
    }
    this.endSpray('tool_placed');
    this.owner = { kind: 'station_slot', stationId };
    return true;
  }

  public placeOnFloor(x: number, z: number, rotationY: number): boolean {
    if (
      !this.active ||
      this.owner.kind !== 'actor_hand' ||
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      !Number.isFinite(rotationY)
    ) {
      return false;
    }
    this.endSpray('tool_placed');
    this.owner = { kind: 'floor', x, z, rotationY };
    return true;
  }

  /** Discrete C / pad X / touch work press starts or extends a bounded spray pulse. */
  public spray(nowSec: number, actorId: string): 'started' | 'sustained' | null {
    if (
      !this.active ||
      !Number.isFinite(nowSec) ||
      this.owner.kind !== 'actor_hand' ||
      this.owner.actorId !== actorId
    ) {
      return null;
    }
    const wasSpraying = this.spraying;
    this.spraying = true;
    this.lastPulseAtSec = nowSec;
    return wasSpraying ? 'sustained' : 'started';
  }

  /** Continuous held work key refreshes active spray without re-emitting press actions. */
  public refreshHold(nowSec: number, actorId: string): void {
    if (
      !this.active ||
      !Number.isFinite(nowSec) ||
      this.owner.kind !== 'actor_hand' ||
      this.owner.actorId !== actorId
    ) {
      return;
    }
    if (this.spraying) {
      this.lastPulseAtSec = nowSec;
    }
  }

  public endSpray(reason: ExtinguisherEndReason): void {
    if (this.spraying) {
      this.spraying = false;
      this.lastEndReason = reason;
    }
    this.lastPulseAtSec = null;
  }

  public update(nowSec: number): void {
    if (!this.active) {
      return;
    }
    if (this.owner.kind !== 'actor_hand') {
      this.spraying = false;
      this.lastPulseAtSec = null;
      return;
    }
    if (!this.spraying || this.lastPulseAtSec === null) {
      return;
    }
    if (nowSec - this.lastPulseAtSec >= this.policy.pressPulseSecDev) {
      this.endSpray('work_released');
    }
  }

  /** Advances cumulative suppression for a burning container; returns progress & completion flag. */
  public applySprayStep(
    containerId: string,
    dtSec: number
  ): { readonly progressSec: number; readonly ratio: number; readonly suppressed: boolean } {
    if (!this.active || !this.spraying || !Number.isFinite(dtSec) || dtSec <= 0) {
      const current = this.suppressionProgress.get(containerId) ?? 0;
      const ratio = Math.min(1, current / this.policy.suppressRequiredSecDev);
      return { progressSec: current, ratio, suppressed: false };
    }
    const next = (this.suppressionProgress.get(containerId) ?? 0) + dtSec;
    if (next >= this.policy.suppressRequiredSecDev) {
      this.suppressionProgress.delete(containerId);
      return { progressSec: this.policy.suppressRequiredSecDev, ratio: 1, suppressed: true };
    }
    this.suppressionProgress.set(containerId, next);
    return {
      progressSec: next,
      ratio: next / this.policy.suppressRequiredSecDev,
      suppressed: false,
    };
  }

  public getSuppressionProgress(containerId: string): number {
    return this.suppressionProgress.get(containerId) ?? 0;
  }

  public clearSuppression(containerId: string): void {
    this.suppressionProgress.delete(containerId);
  }

  public getSnapshot(): KitchenExtinguisherSnapshot | null {
    if (!this.active) {
      return null;
    }
    const progressObj: Record<string, number> = {};
    for (const [id, sec] of this.suppressionProgress.entries()) {
      progressObj[id] = Number(sec.toFixed(4));
    }
    return {
      entityId: this.entityId,
      active: this.active,
      owner: { ...this.owner },
      holderActorId: this.getHolderActorId(),
      spraying: this.isSpraying(),
      lastEndReason: this.lastEndReason,
      policy: this.policy,
      suppressionProgressSecByContainer: progressObj,
    };
  }
}
