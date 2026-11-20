/**
 * Story 4-1 street traffic: deterministic per-actor impact state machine around the shared
 * `KitchenTrafficMotion` lanes (green northbound / blue southbound, Story41 course data).
 *
 * Observation status (stage34 story41-reference-notes): cars and lanes are observed; the impact
 * RESULT (knockback, stun, invulnerability, held items, return) is NOT observed and no collision
 * addendum was available. The response below is therefore an explicit DEV policy:
 *   free --hit--> knockback (pushed clear of the lane, uncontrollable)
 *        --> stunned (in place, uncontrollable) --> invulnerable (controllable, cannot be hit)
 *        --> free
 * The actor keeps its identity and its held item: this module never creates, removes or drops
 * chefs or items. Pure: one external simulation dt, no timers/RAF/renderer; dt <= 0 is a pause.
 */
import {
  KitchenTrafficMotion,
  type KitchenTrafficHit,
  type KitchenTrafficLane,
  type KitchenTrafficPoint,
  type KitchenTrafficVehiclePose
} from './KitchenTrafficMotion';

export type Story41TrafficActorPhase = 'free' | 'knockback' | 'stunned' | 'invulnerable';

/** DEV impact policy (unmeasured; replace with observed values when available). */
export interface Story41TrafficImpactPolicy {
  /** Seconds the knockback slide lasts (actor uncontrollable). */
  readonly knockbackSeconds: number;
  /** Extra lateral clearance beyond the car's half width + actor radius. */
  readonly knockbackClearance: number;
  /** Seconds stunned in place after the slide (actor uncontrollable). */
  readonly stunSeconds: number;
  /** Seconds after the stun during which the actor moves but cannot be hit again. */
  readonly invulnerableSeconds: number;
  /** Visual-only spin during knockback (radians, total). */
  readonly knockbackSpinRadians: number;
}

export const STORY41_TRAFFIC_IMPACT_POLICY_DEV: Story41TrafficImpactPolicy = {
  knockbackSeconds: 0.35,
  knockbackClearance: 0.35,
  stunSeconds: 0.9,
  invulnerableSeconds: 1.5,
  knockbackSpinRadians: Math.PI * 2
};

export const STORY41_TRAFFIC_ACTOR_RADIUS_DEV = 0.32;

export interface Story41TrafficControllerConfig {
  readonly lanes: readonly KitchenTrafficLane[];
  readonly policy?: Story41TrafficImpactPolicy;
  readonly actorRadius?: number;
  /** Height tolerance between actor floor and lane floor for contact (as in `sweepActor`). */
  readonly heightTolerance?: number;
}

/** One actor's movement for this step, supplied by the host after its own movement. */
export interface Story41TrafficActorInput {
  readonly actorId: string;
  /** Pose at the start of the step (before movement). */
  readonly previous: KitchenTrafficPoint;
  /** Pose after the host's movement this step. */
  readonly current: KitchenTrafficPoint;
  readonly yaw: number;
  readonly floorY: number;
  /**
   * Co-op eligibility: false for actors that must not be struck this step (unseated/idle seats,
   * actors in a cutscene/menu, chefs riding something). Defaults to true.
   */
  readonly impactEligible?: boolean;
}

export interface Story41TrafficImpact {
  readonly actorId: string;
  readonly vehicleId: string;
  readonly laneId: string;
  readonly timeSeconds: number;
  /** Actor position at contact and where the knockback ends. */
  readonly from: KitchenTrafficPoint;
  readonly to: KitchenTrafficPoint;
  /** Unit lateral push direction (perpendicular to the lane). */
  readonly push: KitchenTrafficPoint;
  readonly heldItemPolicy: 'preserved';
}

/** Pose the host must apply this step (overrides its own movement while uncontrollable). */
export interface Story41TrafficActorOverride {
  readonly actorId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly controllable: boolean;
  readonly phase: Story41TrafficActorPhase;
}

export interface Story41TrafficStepResult {
  readonly seconds: number;
  readonly vehicles: readonly KitchenTrafficVehiclePose[];
  readonly impacts: readonly Story41TrafficImpact[];
  /** Actors whose pose is driven by the traffic response this step (knockback/stunned). */
  readonly overrides: readonly Story41TrafficActorOverride[];
}

export interface Story41TrafficActorSnapshot {
  readonly actorId: string;
  readonly phase: Story41TrafficActorPhase;
  /** 0..1 progress through the current phase (1 for `free`). */
  readonly phaseProgress: number;
  readonly phaseRemainingSeconds: number;
  readonly controllable: boolean;
  readonly impactEligible: boolean;
  readonly lastVehicleId: string | null;
  /** Visual pose while knocked back or stunned; null while the host drives the actor. */
  readonly pose: { readonly x: number; readonly z: number; readonly yaw: number; readonly spin: number } | null;
}

export interface Story41TrafficSnapshot {
  readonly seconds: number;
  readonly vehicles: readonly KitchenTrafficVehiclePose[];
  readonly actors: readonly Story41TrafficActorSnapshot[];
  readonly policy: Story41TrafficImpactPolicy;
  readonly policySource: 'development';
}

/**
 * Optional host hook: given the knockback end point, return a valid standing point (e.g. clamp
 * to walkable floor / away from stations). Returning null keeps the computed point.
 */
export type Story41TrafficLandingResolver = (
  actorId: string,
  target: KitchenTrafficPoint
) => KitchenTrafficPoint | null;

interface ActorState {
  phase: Story41TrafficActorPhase;
  phaseSec: number;
  from: KitchenTrafficPoint;
  to: KitchenTrafficPoint;
  yaw: number;
  lastVehicleId: string | null;
}

function finitePoint(p: KitchenTrafficPoint): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.z);
}

export class Story41StreetTrafficController {
  private readonly traffic: KitchenTrafficMotion;
  private readonly laneById: ReadonlyMap<string, KitchenTrafficLane>;
  private readonly policy: Story41TrafficImpactPolicy;
  private readonly radius: number;
  private readonly heightTolerance: number;
  private readonly actors = new Map<string, ActorState>();
  /** `actorId|vehicleId` pairs already resolved; a car passage never hits the same chef twice. */
  private readonly consumed = new Set<string>();

  public constructor(config: Story41TrafficControllerConfig, private readonly resolveLanding?: Story41TrafficLandingResolver) {
    this.traffic = new KitchenTrafficMotion(config.lanes);
    this.laneById = new Map(config.lanes.map((lane) => [lane.id, lane]));
    this.policy = config.policy ?? STORY41_TRAFFIC_IMPACT_POLICY_DEV;
    this.radius = config.actorRadius ?? STORY41_TRAFFIC_ACTOR_RADIUS_DEV;
    this.heightTolerance = config.heightTolerance ?? 0.25;
  }

  public get elapsedSeconds(): number {
    return this.traffic.elapsedSeconds;
  }

  /** Retry / course restart: clock to 0, every actor free, consumed contacts cleared. */
  public reset(): void {
    this.traffic.reset();
    this.actors.clear();
    this.consumed.clear();
  }

  /** Roster change: keeps only the given actors (removed chefs lose their traffic state). */
  public setRoster(actorIds: readonly string[]): void {
    const keep = new Set(actorIds);
    for (const id of [...this.actors.keys()]) if (!keep.has(id)) this.removeActor(id);
  }

  public removeActor(actorId: string): void {
    this.actors.delete(actorId);
    for (const key of [...this.consumed]) if (key.startsWith(`${actorId}|`)) this.consumed.delete(key);
  }

  /** True when the actor can currently be struck (free state). */
  public isImpactEligible(actorId: string): boolean {
    return (this.actors.get(actorId)?.phase ?? 'free') === 'free';
  }

  /** True while the host must ignore this actor's input (knockback / stun). */
  public isActorControllable(actorId: string): boolean {
    const phase = this.actors.get(actorId)?.phase ?? 'free';
    return phase === 'free' || phase === 'invulnerable';
  }

  /**
   * One simulation step. Advances traffic by `dtSec`, ages actor states, then checks each eligible
   * free actor's movement segment against the cars over the same interval (deterministic order by
   * actorId, earliest contact first). Pause (dt <= 0): nothing changes.
   */
  public step(dtSec: number, inputs: readonly Story41TrafficActorInput[]): Story41TrafficStepResult {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return { seconds: this.elapsedSeconds, vehicles: this.traffic.getSnapshot(), impacts: [], overrides: this.currentOverrides() };
    }
    const t0 = this.traffic.elapsedSeconds;
    const vehicles = this.traffic.update(dtSec);
    const t1 = this.traffic.elapsedSeconds;
    if (!(t1 > t0)) {
      return { seconds: t1, vehicles, impacts: [], overrides: this.currentOverrides() };
    }

    this.ageStates(dtSec);
    this.pruneConsumed(vehicles);

    const impacts: Story41TrafficImpact[] = [];
    const sorted = [...inputs].sort((a, b) => a.actorId.localeCompare(b.actorId));
    for (const input of sorted) {
      if (!input.actorId || !finitePoint(input.previous) || !finitePoint(input.current)) continue;
      const state = this.stateOf(input.actorId, input.current, input.yaw);
      if (state.phase !== 'free' || input.impactEligible === false) continue;
      const hits = this.traffic.sweepActor(
        input.previous,
        input.current,
        this.radius,
        input.floorY,
        t0,
        t1,
        this.heightTolerance
      );
      const hit = hits.find((h) => !this.consumed.has(`${input.actorId}|${h.vehicleId}`));
      if (!hit) continue;
      this.consumed.add(`${input.actorId}|${hit.vehicleId}`);
      impacts.push(this.beginKnockback(input, state, hit, t0, t1));
    }
    return { seconds: t1, vehicles, impacts, overrides: this.currentOverrides() };
  }

  /** Timed snapshot for visuals/HUD (vehicle poses at the current clock + actor phases). */
  public getSnapshot(): Story41TrafficSnapshot {
    return {
      seconds: this.elapsedSeconds,
      vehicles: this.traffic.getSnapshot(),
      actors: [...this.actors.keys()].sort().map((id) => this.actorSnapshot(id)!),
      policy: this.policy,
      policySource: 'development'
    };
  }

  /** Vehicle poses at an arbitrary simulation time (e.g. render interpolation). */
  public getVehiclesAt(atSeconds: number): readonly KitchenTrafficVehiclePose[] {
    return this.traffic.getSnapshot(atSeconds);
  }

  public actorSnapshot(actorId: string): Story41TrafficActorSnapshot | null {
    const state = this.actors.get(actorId);
    if (!state) return null;
    const duration = this.phaseDuration(state.phase);
    const progress = duration > 0 ? Math.min(1, state.phaseSec / duration) : 1;
    const pose = state.phase === 'knockback' || state.phase === 'stunned' ? this.poseOf(state) : null;
    return {
      actorId,
      phase: state.phase,
      phaseProgress: state.phase === 'free' ? 1 : progress,
      phaseRemainingSeconds: state.phase === 'free' ? 0 : Math.max(0, duration - state.phaseSec),
      controllable: state.phase === 'free' || state.phase === 'invulnerable',
      impactEligible: state.phase === 'free',
      lastVehicleId: state.lastVehicleId,
      pose
    };
  }

  // -- internals ------------------------------------------------------------------------------

  private stateOf(actorId: string, at: KitchenTrafficPoint, yaw: number): ActorState {
    let state = this.actors.get(actorId);
    if (!state) {
      state = { phase: 'free', phaseSec: 0, from: { ...at }, to: { ...at }, yaw, lastVehicleId: null };
      this.actors.set(actorId, state);
    }
    return state;
  }

  private phaseDuration(phase: Story41TrafficActorPhase): number {
    if (phase === 'knockback') return Math.max(0, this.policy.knockbackSeconds);
    if (phase === 'stunned') return Math.max(0, this.policy.stunSeconds);
    if (phase === 'invulnerable') return Math.max(0, this.policy.invulnerableSeconds);
    return 0;
  }

  private ageStates(dtSec: number): void {
    for (const state of this.actors.values()) {
      if (state.phase === 'free') continue;
      let remaining = dtSec;
      // Bounded: each pass finishes a phase or consumes the remaining time.
      for (let guard = 0; guard < 4 && remaining > 0 && state.phase !== 'free'; guard += 1) {
        const left = this.phaseDuration(state.phase) - state.phaseSec;
        if (remaining < left) {
          state.phaseSec += remaining;
          remaining = 0;
        } else {
          remaining -= Math.max(0, left);
          state.phaseSec = 0;
          state.phase =
            state.phase === 'knockback' ? 'stunned' : state.phase === 'stunned' ? 'invulnerable' : 'free';
          if (state.phase !== 'knockback') state.from = { ...state.to };
        }
      }
    }
  }

  /** Forget contacts with cars that have left the road (their ids never repeat). */
  private pruneConsumed(vehicles: readonly KitchenTrafficVehiclePose[]): void {
    if (this.consumed.size === 0) return;
    const live = new Set(vehicles.map((v) => v.id));
    for (const key of [...this.consumed]) {
      const vehicleId = key.slice(key.indexOf('|') + 1);
      if (!live.has(vehicleId)) this.consumed.delete(key);
    }
  }

  private beginKnockback(
    input: Story41TrafficActorInput,
    state: ActorState,
    hit: KitchenTrafficHit,
    t0: number,
    t1: number
  ): Story41TrafficImpact {
    const lane = this.laneById.get(hit.laneId);
    const halfWidth = (lane?.vehicleWidth ?? 0.86) / 2;
    // Actor position at the contact time (linear over the step, as in the sweep).
    const k = (hit.timeSeconds - t0) / (t1 - t0);
    const at = {
      x: input.previous.x + (input.current.x - input.previous.x) * k,
      z: input.previous.z + (input.current.z - input.previous.z) * k
    };
    // Push perpendicular to the lane, towards the side the chef is on (ties go to the lane's right).
    const nx = hit.direction.z;
    const nz = -hit.direction.x;
    const side = (at.x - hit.vehiclePosition.x) * nx + (at.z - hit.vehiclePosition.z) * nz >= 0 ? 1 : -1;
    const along = (at.x - hit.vehiclePosition.x) * hit.direction.x + (at.z - hit.vehiclePosition.z) * hit.direction.z;
    const lateral = halfWidth + this.radius + Math.max(0, this.policy.knockbackClearance);
    let to = {
      x: hit.vehiclePosition.x + hit.direction.x * along + nx * side * lateral,
      z: hit.vehiclePosition.z + hit.direction.z * along + nz * side * lateral
    };
    const resolved = this.resolveLanding?.(input.actorId, to) ?? null;
    if (resolved && finitePoint(resolved)) to = { x: resolved.x, z: resolved.z };

    state.phase = 'knockback';
    // The remainder of this step after contact already counts toward the knockback.
    state.phaseSec = Math.max(0, t1 - hit.timeSeconds);
    state.from = at;
    state.to = to;
    state.yaw = input.yaw;
    state.lastVehicleId = hit.vehicleId;
    // An overrun (phaseSec beyond the knockback length) rolls into the stun on the next step.
    return {
      actorId: input.actorId,
      vehicleId: hit.vehicleId,
      laneId: hit.laneId,
      timeSeconds: hit.timeSeconds,
      from: at,
      to,
      push: { x: nx * side, z: nz * side },
      heldItemPolicy: 'preserved'
    };
  }

  private poseOf(state: ActorState): { x: number; z: number; yaw: number; spin: number } {
    if (state.phase !== 'knockback') return { x: state.to.x, z: state.to.z, yaw: state.yaw, spin: 0 };
    const duration = this.phaseDuration('knockback');
    const k = duration > 0 ? Math.min(1, state.phaseSec / duration) : 1;
    const eased = 1 - (1 - k) * (1 - k);
    return {
      x: state.from.x + (state.to.x - state.from.x) * eased,
      z: state.from.z + (state.to.z - state.from.z) * eased,
      yaw: state.yaw,
      spin: this.policy.knockbackSpinRadians * eased
    };
  }

  private currentOverrides(): Story41TrafficActorOverride[] {
    const out: Story41TrafficActorOverride[] = [];
    for (const [actorId, state] of [...this.actors.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      if (state.phase !== 'knockback' && state.phase !== 'stunned') continue;
      const pose = this.poseOf(state);
      out.push({ actorId, x: pose.x, z: pose.z, yaw: pose.yaw, controllable: false, phase: state.phase });
    }
    return out;
  }
}
