import {
  STORY34_PORTAL_COOLDOWN_SECONDS_DEV,
  STORY34_PORTALS_DEV,
  type Story34PortalId,
  type Story34PortalPairId,
  type Story34RegionId
} from './Story34KitchenLayout';

export interface Story34PortalExitPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story34PortalEndpointConfig {
  readonly id: Story34PortalId;
  readonly pairId: Story34PortalPairId;
  readonly region: Story34RegionId;
  readonly targetPortalId: Story34PortalId;
  readonly center: { readonly x: number; readonly y: number; readonly z: number };
  readonly triggerRadius: number;
  readonly exitPose: Story34PortalExitPose;
}

export interface Story34PortalTransitConfig {
  readonly portals: Readonly<Record<Story34PortalId, Story34PortalEndpointConfig>>;
  readonly cooldownSeconds: number;
  readonly elevationTolerance: number;
}

export interface Story34PortalActorPose {
  readonly actorId: string;
  /** Y is the actor's floor/feet height, using the same world convention as portal centers. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Story34PortalTransfer {
  readonly actorId: string;
  readonly fromPortalId: Story34PortalId;
  readonly toPortalId: Story34PortalId;
  readonly fromRegion: Story34RegionId;
  readonly toRegion: Story34RegionId;
  readonly pairId: Story34PortalPairId;
  readonly exitPose: Story34PortalExitPose;
}

export const STORY34_PORTAL_ELEVATION_TOLERANCE_DEV = 0.25;
export const STORY34_PORTAL_TRANSIT_CONFIG_DEV: Story34PortalTransitConfig = {
  portals: STORY34_PORTALS_DEV,
  cooldownSeconds: STORY34_PORTAL_COOLDOWN_SECONDS_DEV,
  elevationTolerance: STORY34_PORTAL_ELEVATION_TOLERANCE_DEV
};

const PORTAL_IDS: readonly Story34PortalId[] = [
  'cyan_outer',
  'cyan_inner',
  'purple_inner',
  'purple_outer'
];
const REGIONS: readonly Story34RegionId[] = ['left', 'center', 'right'];
const PAIR_IDS: readonly Story34PortalPairId[] = ['cyan', 'purple'];

interface ActorTransitState {
  armed: boolean;
  cooldownRemainingSeconds: number;
  pending: Story34PortalTransfer | null;
}

function clonePortalConfig(
  config: Story34PortalTransitConfig
): Story34PortalTransitConfig {
  if (!config || !config.portals || Object.keys(config.portals).length !== PORTAL_IDS.length) {
    throw new RangeError('Story 3-4 portal config must define exactly four endpoints.');
  }
  const portals = {} as Record<Story34PortalId, Story34PortalEndpointConfig>;
  for (const portalId of PORTAL_IDS) {
    const portal = config.portals[portalId];
    if (
      !portal ||
      !portal.center ||
      !portal.exitPose ||
      portal.id !== portalId ||
      !PORTAL_IDS.includes(portal.targetPortalId) ||
      !REGIONS.includes(portal.region) ||
      !PAIR_IDS.includes(portal.pairId) ||
      !Number.isFinite(portal.center.x) ||
      !Number.isFinite(portal.center.y) ||
      !Number.isFinite(portal.center.z) ||
      !Number.isFinite(portal.triggerRadius) ||
      portal.triggerRadius <= 0 ||
      !Number.isFinite(portal.exitPose.x) ||
      !Number.isFinite(portal.exitPose.y) ||
      !Number.isFinite(portal.exitPose.z) ||
      !Number.isFinite(portal.exitPose.yaw)
    ) {
      throw new RangeError(`Story 3-4 portal ${portalId} needs finite coordinates and a positive trigger radius.`);
    }
    portals[portalId] = {
      id: portal.id,
      pairId: portal.pairId,
      region: portal.region,
      targetPortalId: portal.targetPortalId,
      center: { ...portal.center },
      triggerRadius: portal.triggerRadius,
      exitPose: { ...portal.exitPose }
    };
  }

  for (const portalId of PORTAL_IDS) {
    const portal = portals[portalId];
    const target = portals[portal.targetPortalId];
    if (
      !target ||
      target.targetPortalId !== portal.id ||
      target.pairId !== portal.pairId
    ) {
      throw new RangeError(`Story 3-4 portal ${portalId} must target its reciprocal endpoint in the same pair.`);
    }
  }
  if (
    !Number.isFinite(config.cooldownSeconds) ||
    config.cooldownSeconds < 0 ||
    !Number.isFinite(config.elevationTolerance) ||
    config.elevationTolerance < 0
  ) {
    throw new RangeError('Story 3-4 portal cooldown and elevation tolerance must be finite and non-negative.');
  }
  return {
    portals,
    cooldownSeconds: config.cooldownSeconds,
    elevationTolerance: config.elevationTolerance
  };
}

function isWithinTrigger(
  actor: Story34PortalActorPose,
  portal: Story34PortalEndpointConfig,
  elevationTolerance: number
): boolean {
  if (Math.abs(actor.y - portal.center.y) > elevationTolerance) return false;
  const dx = actor.x - portal.center.x;
  const dz = actor.z - portal.center.z;
  return dx * dx + dz * dz <= portal.triggerRadius * portal.triggerRadius;
}

/**
 * Four-endpoint, per-actor transit proposals. A proposal does not mutate actor pose or inventory;
 * the host commits only after its destination occupancy check succeeds.
 */
export class Story34PortalTransit {
  private readonly config: Story34PortalTransitConfig;
  private readonly actors = new Map<string, ActorTransitState>();

  constructor(config: Story34PortalTransitConfig = STORY34_PORTAL_TRANSIT_CONFIG_DEV) {
    this.config = clonePortalConfig(config);
  }

  /** Returns at most one proposal per actor; non-positive or non-finite dt leaves state unchanged. */
  public update(
    dtSeconds: number,
    actorPoses: readonly Story34PortalActorPose[]
  ): readonly Story34PortalTransfer[] {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return [];

    const proposals: Story34PortalTransfer[] = [];
    const seen = new Set<string>();
    for (const actor of actorPoses) {
      if (
        !actor.actorId ||
        !actor.actorId.trim() ||
        !Number.isFinite(actor.x) ||
        !Number.isFinite(actor.y) ||
        !Number.isFinite(actor.z)
      ) {
        throw new TypeError('Story 3-4 portal actors need a non-empty ID and finite XYZ coordinates.');
      }
      if (seen.has(actor.actorId)) continue;
      seen.add(actor.actorId);

      let state = this.actors.get(actor.actorId);
      if (!state) {
        state = { armed: true, cooldownRemainingSeconds: 0, pending: null };
        this.actors.set(actor.actorId, state);
      }
      if (state.pending) continue;

      state.cooldownRemainingSeconds = Math.max(
        0,
        state.cooldownRemainingSeconds - dtSeconds
      );
      const activePortals = PORTAL_IDS.filter((portalId) =>
        isWithinTrigger(
          actor,
          this.config.portals[portalId],
          this.config.elevationTolerance
        )
      );

      if (!state.armed) {
        if (state.cooldownRemainingSeconds === 0 && activePortals.length === 0) {
          state.armed = true;
        } else {
          continue;
        }
      }

      const fromPortalId = activePortals[0];
      if (!fromPortalId) continue;
      const from = this.config.portals[fromPortalId];
      const to = this.config.portals[from.targetPortalId];
      const proposal: Story34PortalTransfer = Object.freeze({
        actorId: actor.actorId,
        fromPortalId,
        toPortalId: to.id,
        fromRegion: from.region,
        toRegion: to.region,
        pairId: from.pairId,
        exitPose: Object.freeze({ ...to.exitPose })
      });
      state.pending = proposal;
      proposals.push(proposal);
    }
    return proposals;
  }

  /** Accept only the exact pending proposal returned by update(). */
  public commit(proposal: Story34PortalTransfer): boolean {
    const state = this.actors.get(proposal.actorId);
    if (!state || state.pending !== proposal) return false;
    state.pending = null;
    state.armed = false;
    state.cooldownRemainingSeconds = this.config.cooldownSeconds;
    return true;
  }

  /** Rejected destinations still require clearing every trigger before another attempt. */
  public reject(proposal: Story34PortalTransfer): boolean {
    const state = this.actors.get(proposal.actorId);
    if (!state || state.pending !== proposal) return false;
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
