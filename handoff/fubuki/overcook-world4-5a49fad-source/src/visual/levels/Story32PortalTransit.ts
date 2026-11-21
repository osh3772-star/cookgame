import { STORY32_PORTALS_DEV, type Story32PortalSpecDev } from './Story32KitchenLayout';

export type Story32PortalSide = 'left' | 'right';

export interface Story32PortalEntrance {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface Story32PortalExitPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story32PortalEndpointConfig {
  /** Destination pose for an actor entering this side. */
  readonly entrance: Story32PortalEntrance;
  readonly exitPose: Story32PortalExitPose;
}

export interface Story32PortalTransitConfig {
  readonly left: Story32PortalEndpointConfig;
  readonly right: Story32PortalEndpointConfig;
  readonly cooldownSeconds: number;
}

export interface Story32PortalActorPose {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
}

export interface Story32PortalTransfer {
  readonly actorId: string;
  readonly from: Story32PortalSide;
  readonly to: Story32PortalSide;
  readonly exitPose: Story32PortalExitPose;
}

// Authored DEV policy only; the original cooldown has not been measured.
export const STORY32_PORTAL_COOLDOWN_SECONDS_DEV = 1;

function entranceFromLayout(portal: Story32PortalSpecDev): Story32PortalEntrance {
  const width = portal.triggerBounds.maxX - portal.triggerBounds.minX;
  const depth = portal.triggerBounds.maxZ - portal.triggerBounds.minZ;
  return {
    x: portal.center.x,
    z: portal.center.z,
    radius: Math.min(width, depth) / 2
  };
}

export const STORY32_PORTAL_TRANSIT_CONFIG_DEV: Story32PortalTransitConfig = {
  left: {
    entrance: entranceFromLayout(STORY32_PORTALS_DEV.left),
    exitPose: { ...STORY32_PORTALS_DEV.right.exitPose }
  },
  right: {
    entrance: entranceFromLayout(STORY32_PORTALS_DEV.right),
    exitPose: { ...STORY32_PORTALS_DEV.left.exitPose }
  },
  cooldownSeconds: STORY32_PORTAL_COOLDOWN_SECONDS_DEV
};

interface ActorTransitState {
  armed: boolean;
  cooldownRemainingSeconds: number;
  pending: Story32PortalTransfer | null;
}

function copyEndpoint(endpoint: Story32PortalEndpointConfig): Story32PortalEndpointConfig {
  return {
    entrance: { ...endpoint.entrance },
    exitPose: { ...endpoint.exitPose }
  };
}

function validateEndpoint(side: Story32PortalSide, endpoint: Story32PortalEndpointConfig): void {
  const { x, z, radius } = endpoint.entrance;
  const { x: exitX, y, z: exitZ, yaw } = endpoint.exitPose;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    !Number.isFinite(radius) ||
    radius <= 0 ||
    !Number.isFinite(exitX) ||
    !Number.isFinite(y) ||
    !Number.isFinite(exitZ) ||
    !Number.isFinite(yaw)
  ) {
    throw new RangeError(`Story 3-2 ${side} portal needs finite entrance and exit coordinates, and a positive radius.`);
  }
}

function isWithinEntrance(x: number, z: number, entrance: Story32PortalEntrance): boolean {
  const dx = x - entrance.x;
  const dz = z - entrance.z;
  return dx * dx + dz * dz <= entrance.radius * entrance.radius;
}

/**
 * Simulation-dt portal trigger. The host resolves each proposed transfer by moving the actor
 * (including its unchanged held-item state) and calling commit(), or by calling reject() when
 * the destination is occupied.
 */
export class Story32PortalTransit {
  private readonly config: Story32PortalTransitConfig;
  private readonly actors = new Map<string, ActorTransitState>();

  constructor(config: Story32PortalTransitConfig = STORY32_PORTAL_TRANSIT_CONFIG_DEV) {
    validateEndpoint('left', config.left);
    validateEndpoint('right', config.right);
    if (!Number.isFinite(config.cooldownSeconds) || config.cooldownSeconds < 0) {
      throw new RangeError('Story 3-2 portal cooldown must be finite and non-negative.');
    }
    this.config = {
      left: copyEndpoint(config.left),
      right: copyEndpoint(config.right),
      cooldownSeconds: config.cooldownSeconds
    };
  }

  /** Returns at most one proposal per actor per call; dt=0 freezes transit while paused. */
  public update(
    dtSeconds: number,
    actorPoses: readonly Story32PortalActorPose[]
  ): readonly Story32PortalTransfer[] {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return [];

    const transfers: Story32PortalTransfer[] = [];
    const seen = new Set<string>();
    for (const actor of actorPoses) {
      if (!actor.actorId || !Number.isFinite(actor.x) || !Number.isFinite(actor.z)) {
        throw new TypeError('Story 3-2 portal actors need a non-empty id and finite X/Z position.');
      }
      if (seen.has(actor.actorId)) continue;
      seen.add(actor.actorId);

      let state = this.actors.get(actor.actorId);
      if (!state) {
        state = { armed: true, cooldownRemainingSeconds: 0, pending: null };
        this.actors.set(actor.actorId, state);
      }
      if (state.pending) continue;

      state.cooldownRemainingSeconds = Math.max(0, state.cooldownRemainingSeconds - dtSeconds);
      const inLeft = isWithinEntrance(actor.x, actor.z, this.config.left.entrance);
      const inRight = isWithinEntrance(actor.x, actor.z, this.config.right.entrance);

      if (!state.armed) {
        if (state.cooldownRemainingSeconds === 0 && !inLeft && !inRight) state.armed = true;
        else continue;
      }

      const from: Story32PortalSide | null = inLeft ? 'left' : inRight ? 'right' : null;
      if (!from) continue;
      const to: Story32PortalSide = from === 'left' ? 'right' : 'left';
      const transfer: Story32PortalTransfer = {
        actorId: actor.actorId,
        from,
        to,
        exitPose: { ...this.config[from].exitPose }
      };
      state.pending = transfer;
      transfers.push(transfer);
    }
    return transfers;
  }

  /** Accept only the exact pending proposal returned by update(). */
  public commit(transfer: Story32PortalTransfer): boolean {
    const state = this.actors.get(transfer.actorId);
    if (!state || state.pending !== transfer) return false;
    state.pending = null;
    state.armed = false;
    state.cooldownRemainingSeconds = this.config.cooldownSeconds;
    return true;
  }

  /**
   * Reject a proposal (for example, an occupied exit); the actor must leave both trigger zones
   * before it can request another transit.
   */
  public reject(transfer: Story32PortalTransfer): boolean {
    const state = this.actors.get(transfer.actorId);
    if (!state || state.pending !== transfer) return false;
    state.pending = null;
    state.armed = false;
    state.cooldownRemainingSeconds = 0;
    return true;
  }

  public removeActor(actorId: string): void {
    this.actors.delete(actorId);
  }

  public reset(): void {
    this.actors.clear();
  }
}
