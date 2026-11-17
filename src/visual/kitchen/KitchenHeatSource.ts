/**
 * W-Stage 5 heat sources (Spec Ch. 10.3, 14.4–14.6).
 *
 * Two deliberately separate models:
 * - `BellowsWorkTracker`: a chef pumping bellows at a grill boosts that grill's heat rate. Bellows
 *   never create fuel and never turn the grill into a wood-fuelled campfire (Ch. 10.3, 14.6).
 * - `CampfireFuelModel`: fuel ledger for a campfire (Ch. 14.4). Chopped wood is a fuel transfer,
 *   never a food transfer, and fuel state never touches the food tree. Delivered as an API only;
 *   no campfire scene, station or course is connected yet.
 *
 * Every number here is a `development-playable` setting. M-DLC-01 (bellows) and M-DLC-02 (wood
 * fuel) are unmeasured; nothing in this file states retail behaviour.
 */
import type { ExecutionProfile } from './kitchen-core';
import { DomainError } from './kitchen-core';
import { INGREDIENT_CATALOG_BY_ID, NON_FOOD_UTILITY_OBJECTS } from './kitchen-catalog-data';

/** Minimal surface of `KitchenSimulation` used by heat sources (kept structural to avoid cycles). */
export interface StationHeatRateTarget {
  setStationHeatRate(stationId: string, rate: number): void;
}

// ---------------------------------------------------------------------------------------------
// Bellows on a grill (M-DLC-01)
// ---------------------------------------------------------------------------------------------

export interface GrillBellowsPolicy {
  readonly policyId: string;
  readonly profile: ExecutionProfile;
  readonly measurementId: 'M-DLC-01';
  readonly evidenceGrade: 'UNMEASURED';
  /** Grill heat-work rate without bellows, in simulation work ticks per tick. */
  readonly baseHeatRate: number;
  /** Multiplier applied to `baseHeatRate` while bellows work is active. */
  readonly bellowsBoostMultiplier: number;
  /** One pump keeps the work active for this long; repeated pumps extend it. */
  readonly pumpHoldSec: number;
}

export const DEVELOPMENT_GRILL_BELLOWS_POLICY: GrillBellowsPolicy = {
  policyId: 'dev.grill_bellows.v1',
  profile: 'development-playable',
  measurementId: 'M-DLC-01',
  evidenceGrade: 'UNMEASURED',
  baseHeatRate: 1,
  bellowsBoostMultiplier: 1.5,
  pumpHoldSec: 0.6
};

export function resolveGrillBellowsPolicy(
  overrides?: Partial<Pick<GrillBellowsPolicy, 'baseHeatRate' | 'bellowsBoostMultiplier' | 'pumpHoldSec'>>
): GrillBellowsPolicy {
  const next: GrillBellowsPolicy = { ...DEVELOPMENT_GRILL_BELLOWS_POLICY, ...(overrides ?? {}) };
  if (!Number.isFinite(next.baseHeatRate) || next.baseHeatRate < 0) {
    throw new DomainError('INVALID_BELLOWS_POLICY:baseHeatRate');
  }
  if (!Number.isFinite(next.bellowsBoostMultiplier) || next.bellowsBoostMultiplier < 1) {
    throw new DomainError('INVALID_BELLOWS_POLICY:bellowsBoostMultiplier');
  }
  if (!Number.isFinite(next.pumpHoldSec) || next.pumpHoldSec <= 0) {
    throw new DomainError('INVALID_BELLOWS_POLICY:pumpHoldSec');
  }
  return next;
}

export type BellowsEndReason =
  | 'work_released'
  | 'target_lost'
  | 'tool_changed'
  | 'course_changed'
  /** Input interrupted: cancel key, window blur or hidden tab. */
  | 'input_cancelled'
  /** Kitchen mode left (Story 1-6 returned to). */
  | 'mode_changed'
  | 'disposed';

export interface HeatSourceEvent {
  readonly seq: number;
  readonly atSec: number;
  readonly type:
    | 'BellowsWorkStarted'
    | 'BellowsWorkSustained'
    | 'BellowsWorkEnded'
    | 'FuelAdded'
    | 'FuelRejected'
    | 'FuelIgnited'
    | 'FuelExtinguished'
    | 'FuelDepleted';
  readonly sourceId: string;
  readonly actorId: string | null;
  readonly detail?: string;
}

export interface BellowsWorkState {
  readonly active: boolean;
  readonly actorId: string | null;
  readonly targetStationId: string | null;
  readonly startedAtSec: number | null;
  readonly lastPumpAtSec: number | null;
  readonly pumpCount: number;
  readonly lastEndReason: BellowsEndReason | null;
}

const MAX_RECENT_EVENTS = 24;

class HeatEventLog {
  private seq = 0;
  private readonly recent: HeatSourceEvent[] = [];
  private readonly counts: Record<string, number> = {};

  push(event: Omit<HeatSourceEvent, 'seq'>): HeatSourceEvent {
    this.seq += 1;
    const full: HeatSourceEvent = { ...event, seq: this.seq };
    this.recent.push(full);
    if (this.recent.length > MAX_RECENT_EVENTS) this.recent.shift();
    this.counts[event.type] = (this.counts[event.type] ?? 0) + 1;
    return full;
  }

  snapshot(): { readonly recent: readonly HeatSourceEvent[]; readonly counts: Readonly<Record<string, number>> } {
    return { recent: [...this.recent], counts: { ...this.counts } };
  }
}

/**
 * Start / sustain / end state machine for bellows work on one grill (Ch. 14.6). Food presence on the
 * grill is never read here: `bellowsActive` and `grillContainsFood` stay independent.
 */
export class BellowsWorkTracker {
  private policy: GrillBellowsPolicy;
  private state: BellowsWorkState = {
    active: false,
    actorId: null,
    targetStationId: null,
    startedAtSec: null,
    lastPumpAtSec: null,
    pumpCount: 0,
    lastEndReason: null
  };
  private readonly log = new HeatEventLog();

  constructor(policy: GrillBellowsPolicy = DEVELOPMENT_GRILL_BELLOWS_POLICY) {
    this.policy = policy;
  }

  getPolicy(): GrillBellowsPolicy {
    return this.policy;
  }

  setPolicy(policy: GrillBellowsPolicy): void {
    this.policy = policy;
  }

  getState(): BellowsWorkState {
    return { ...this.state };
  }

  getEvents() {
    return this.log.snapshot();
  }

  /** One active work input on a valid grill target. Starts work or extends the hold window. */
  pump(nowSec: number, actorId: string, grillStationId: string): 'started' | 'sustained' {
    const s = this.state;
    if (s.active && (s.actorId !== actorId || s.targetStationId !== grillStationId)) {
      this.end(nowSec, 'target_lost');
    }
    if (!this.state.active) {
      this.state = {
        active: true,
        actorId,
        targetStationId: grillStationId,
        startedAtSec: nowSec,
        lastPumpAtSec: nowSec,
        pumpCount: 1,
        lastEndReason: null
      };
      this.log.push({ atSec: nowSec, type: 'BellowsWorkStarted', sourceId: grillStationId, actorId });
      return 'started';
    }
    this.state = { ...this.state, lastPumpAtSec: nowSec, pumpCount: this.state.pumpCount + 1 };
    this.log.push({ atSec: nowSec, type: 'BellowsWorkSustained', sourceId: grillStationId, actorId });
    return 'sustained';
  }

  /**
   * Continuous held input on the same active work: moves the hold window forward without a new
   * event or pump count, so a held key keeps one Started…Ended span. Returns false when inactive
   * or when the actor/target does not match the active work.
   */
  refreshHold(nowSec: number, actorId: string, grillStationId: string): boolean {
    const s = this.state;
    if (!s.active || s.actorId !== actorId || s.targetStationId !== grillStationId) return false;
    this.state = { ...s, lastPumpAtSec: nowSec };
    return true;
  }

  /** Per-frame check. Ends when the hold window lapses or the target is no longer valid. */
  update(nowSec: number, targetStillValid: boolean): void {
    if (!this.state.active) return;
    if (!targetStillValid) {
      this.end(nowSec, 'target_lost');
    } else if (this.state.lastPumpAtSec !== null && nowSec - this.state.lastPumpAtSec > this.policy.pumpHoldSec) {
      this.end(nowSec, 'work_released');
    }
  }

  end(nowSec: number, reason: BellowsEndReason): void {
    if (!this.state.active) return;
    const { actorId, targetStationId } = this.state;
    this.state = { ...this.state, active: false, lastEndReason: reason };
    this.log.push({
      atSec: nowSec,
      type: 'BellowsWorkEnded',
      sourceId: targetStationId ?? 'grill',
      actorId,
      detail: reason
    });
  }

  /** Heat rate the grill station should use this frame. */
  heatRateFor(grillStationId: string): number {
    const boosted = this.state.active && this.state.targetStationId === grillStationId;
    return this.policy.baseHeatRate * (boosted ? this.policy.bellowsBoostMultiplier : 1);
  }

  applyToSimulation(sim: StationHeatRateTarget, grillStationId: string): number {
    const rate = this.heatRateFor(grillStationId);
    sim.setStationHeatRate(grillStationId, rate);
    return rate;
  }
}

// ---------------------------------------------------------------------------------------------
// Campfire fuel ledger (M-DLC-02) — API only, not connected to a scene yet
// ---------------------------------------------------------------------------------------------

/** Ch. 14.4 minimal state, verbatim field names. */
export interface FuelState {
  readonly fuelUnits: number;
  readonly capacityUnits: number | null;
  readonly burnRatePerSecond: number | null;
  readonly heatEnabled: boolean;
  readonly sourcePolicyId: string;
}

/** Item ids accepted as fuel. Only prepared wood; raw logs need preparation first (Ch. 6.5). */
export type CampfireFuelItemId = 'chopped_wood';

export interface CampfireFuelPolicy {
  readonly policyId: string;
  readonly profile: ExecutionProfile;
  readonly measurementId: 'M-DLC-02';
  readonly evidenceGrade: 'UNMEASURED';
  readonly capacityUnits: number | null;
  readonly burnRatePerSecond: number | null;
  readonly unitsPerChoppedWood: number;
  /** When fuel runs out: keep batch progress and pause heating. A development policy, not a retail fact. */
  readonly outOfFuelPolicy: 'preserve_then_stop';
  readonly ignitesOnFuelInsert: boolean;
}

export const DEVELOPMENT_CAMPFIRE_FUEL_POLICY: CampfireFuelPolicy = {
  policyId: 'dev.campfire_fuel.v1',
  profile: 'development-playable',
  measurementId: 'M-DLC-02',
  evidenceGrade: 'UNMEASURED',
  capacityUnits: 4,
  burnRatePerSecond: 0.05,
  unitsPerChoppedWood: 1,
  outOfFuelPolicy: 'preserve_then_stop',
  ignitesOnFuelInsert: true
};

export type FuelInsertOutcome =
  | Readonly<{ kind: 'accepted'; unitsAdded: number; state: FuelState; duplicateCommand: boolean }>
  | Readonly<{
      kind: 'rejected';
      reason: 'NOT_FUEL' | 'FOOD_IS_NOT_FUEL' | 'RAW_WOOD_NEEDS_PREP' | 'FUEL_FULL';
    }>;

export interface FuelAdvanceResult {
  readonly consumedUnits: number;
  readonly depleted: boolean;
  readonly heatEnabled: boolean;
}

const NON_FOOD_IDS = new Set<string>(NON_FOOD_UTILITY_OBJECTS);

/**
 * Fuel ledger for one campfire. It owns only fuel numbers and ignition; food batches stay in
 * `KitchenSimulation`. Pausing heat (rate 0) preserves batch progress there.
 */
export class CampfireFuelModel {
  public readonly campfireId: string;
  private readonly policy: CampfireFuelPolicy;
  private fuelUnits = 0;
  private heatEnabled = false;
  private elapsedSec = 0;
  private readonly receipts = new Map<string, FuelInsertOutcome>();
  private readonly log = new HeatEventLog();

  constructor(campfireId: string, policy: CampfireFuelPolicy = DEVELOPMENT_CAMPFIRE_FUEL_POLICY) {
    if (policy.profile === 'reference-strict') {
      if (policy.capacityUnits === null) throw new DomainError('STRICT_UNMEASURED:campfire.capacityUnits');
      if (policy.burnRatePerSecond === null) throw new DomainError('STRICT_UNMEASURED:campfire.burnRatePerSecond');
    }
    if (!(policy.unitsPerChoppedWood > 0)) throw new DomainError('INVALID_FUEL_POLICY:unitsPerChoppedWood');
    this.campfireId = campfireId;
    this.policy = policy;
  }

  getPolicy(): CampfireFuelPolicy {
    return this.policy;
  }

  getState(): FuelState {
    return {
      fuelUnits: Number(this.fuelUnits.toFixed(6)),
      capacityUnits: this.policy.capacityUnits,
      burnRatePerSecond: this.policy.burnRatePerSecond,
      heatEnabled: this.heatEnabled,
      sourcePolicyId: this.policy.policyId
    };
  }

  getEvents() {
    return this.log.snapshot();
  }

  /** Fuel transfer (not a food transfer). Idempotent per commandId. */
  insertFuel(itemId: string, actorId: string, commandId: string): FuelInsertOutcome {
    const prior = this.receipts.get(commandId);
    if (prior) return prior.kind === 'accepted' ? { ...prior, duplicateCommand: true } : prior;
    const reject = (reason: Extract<FuelInsertOutcome, { kind: 'rejected' }>['reason']): FuelInsertOutcome => {
      const out: FuelInsertOutcome = { kind: 'rejected', reason };
      this.receipts.set(commandId, out);
      this.log.push({ atSec: this.elapsedSec, type: 'FuelRejected', sourceId: this.campfireId, actorId, detail: `${itemId}:${reason}` });
      return out;
    };
    if (itemId === 'wood_log') return reject('RAW_WOOD_NEEDS_PREP');
    if (INGREDIENT_CATALOG_BY_ID.has(itemId)) return reject('FOOD_IS_NOT_FUEL');
    if (itemId !== 'chopped_wood' || !NON_FOOD_IDS.has(itemId)) return reject('NOT_FUEL');
    const capacity = this.policy.capacityUnits;
    if (capacity !== null && this.fuelUnits >= capacity) return reject('FUEL_FULL');
    const before = this.fuelUnits;
    const raw = before + this.policy.unitsPerChoppedWood;
    this.fuelUnits = capacity !== null ? Math.min(capacity, raw) : raw;
    if (this.policy.ignitesOnFuelInsert && !this.heatEnabled) this.ignite(actorId);
    const out: FuelInsertOutcome = {
      kind: 'accepted',
      unitsAdded: Number((this.fuelUnits - before).toFixed(6)),
      state: this.getState(),
      duplicateCommand: false
    };
    this.receipts.set(commandId, out);
    this.log.push({ atSec: this.elapsedSec, type: 'FuelAdded', sourceId: this.campfireId, actorId, detail: String(out.unitsAdded) });
    return out;
  }

  ignite(actorId: string | null = null): boolean {
    if (this.heatEnabled || this.fuelUnits <= 0) return false;
    this.heatEnabled = true;
    this.log.push({ atSec: this.elapsedSec, type: 'FuelIgnited', sourceId: this.campfireId, actorId });
    return true;
  }

  extinguish(actorId: string | null = null): boolean {
    if (!this.heatEnabled) return false;
    this.heatEnabled = false;
    this.log.push({ atSec: this.elapsedSec, type: 'FuelExtinguished', sourceId: this.campfireId, actorId });
    return true;
  }

  /** Burns fuel only while lit. Reaching zero turns heat off (preserve_then_stop). */
  advance(dtSec: number): FuelAdvanceResult {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return { consumedUnits: 0, depleted: false, heatEnabled: this.heatEnabled };
    }
    this.elapsedSec += dtSec;
    if (!this.heatEnabled || this.policy.burnRatePerSecond === null) {
      return { consumedUnits: 0, depleted: false, heatEnabled: this.heatEnabled };
    }
    const consumed = Math.min(this.fuelUnits, this.policy.burnRatePerSecond * dtSec);
    this.fuelUnits -= consumed;
    let depleted = false;
    if (this.fuelUnits <= 1e-9) {
      this.fuelUnits = 0;
      this.heatEnabled = false;
      depleted = true;
      this.log.push({ atSec: this.elapsedSec, type: 'FuelDepleted', sourceId: this.campfireId, actorId: null });
    }
    return { consumedUnits: Number(consumed.toFixed(6)), depleted, heatEnabled: this.heatEnabled };
  }

  /** Rate 0 while unlit/empty pauses the batch without resetting its progress. */
  heatRateFor(baseHeatRate: number): number {
    return this.heatEnabled ? baseHeatRate : 0;
  }

  /** Follow-up campfire integration hook: one call per frame after `advance`. Not wired yet. */
  applyToSimulation(sim: StationHeatRateTarget, campfireStationId: string, baseHeatRate = 1): number {
    const rate = this.heatRateFor(baseHeatRate);
    sim.setStationHeatRate(campfireStationId, rate);
    return rate;
  }
}
