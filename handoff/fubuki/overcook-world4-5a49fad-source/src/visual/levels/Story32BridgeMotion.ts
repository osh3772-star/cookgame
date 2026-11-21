/**
 * Story 3-2 alternating bridges (pure; no timers/RAF/renderer). Three fixed islands; the
 * left↔centre bridge and the centre↔right bridge take turns connecting (observation: each is four
 * stepping stones). This module only produces a continuous `extension` (0 = gone, 1 = fully laid)
 * and a walkability flag per bridge from simulation seconds. How extension maps to stones rising,
 * sinking or sliding is decided by the visual/central integration after the final observation.
 *
 * Sequence per switch: the open bridge holds → retracts → both closed (gap) → the other extends.
 * READY: left open, right closed. All timings are DEV policy, not retail measurements.
 */

export type Story32BridgeSide = 'left' | 'right';
export type Story32BridgePhase = 'open' | 'retracting' | 'closed' | 'extending';

export interface Story32BridgeMotionConfig {
  /** Seconds a bridge stays fully open before retracting. */
  readonly holdSeconds: number;
  /** Seconds for one retract, and for one extend. */
  readonly transitionSeconds: number;
  /** Seconds both bridges stay closed between the retract and the next extend. */
  readonly closedGapSeconds: number;
  /** Bridge open at simulation time 0. */
  readonly initialOpenSide: Story32BridgeSide;
  /** Chefs may walk the bridge only at or above this extension (1 = only when fully laid). */
  readonly walkableMinExtension: number;
}

export const STORY32_BRIDGE_HOLD_SECONDS_DEV = 20;
export const STORY32_BRIDGE_TRANSITION_SECONDS_DEV = 2;
export const STORY32_BRIDGE_CLOSED_GAP_SECONDS_DEV = 1;

export const STORY32_BRIDGE_MOTION_CONFIG_DEV: Story32BridgeMotionConfig = {
  holdSeconds: STORY32_BRIDGE_HOLD_SECONDS_DEV,
  transitionSeconds: STORY32_BRIDGE_TRANSITION_SECONDS_DEV,
  closedGapSeconds: STORY32_BRIDGE_CLOSED_GAP_SECONDS_DEV,
  initialOpenSide: 'left',
  walkableMinExtension: 1
};

export interface Story32BridgeState {
  /** 0 = absent, 1 = fully laid; continuous over time. */
  readonly extension: number;
  readonly walkable: boolean;
  readonly phase: Story32BridgePhase;
}

export interface Story32BridgeSnapshot {
  readonly left: Story32BridgeState;
  readonly right: Story32BridgeState;
  /** Completed switches since time 0 (0 during the first hold/transition). */
  readonly cycleIndex: number;
  /** Side whose bridge is open or about to retract in the current switch. */
  readonly fromSide: Story32BridgeSide;
  /** Side whose bridge extends at the end of the current switch. */
  readonly toSide: Story32BridgeSide;
  /** Seconds into the current switch (hold + retract + gap + extend). */
  readonly switchSeconds: number;
}

function otherSide(side: Story32BridgeSide): Story32BridgeSide {
  return side === 'left' ? 'right' : 'left';
}

function finiteNonNegative(value: number, fallback: number): number {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function finitePositive(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * Bridge state at `simulationSeconds` (negative/non-finite → 0). Within one switch of length
 * `hold + 2·transition + gap`: [0, hold) from-side open; [hold, hold+T) from-side retracting;
 * [.., +gap) both closed; [.., +T) to-side extending. The next switch starts with the to-side open,
 * so extension is continuous across every boundary.
 */
export function getStory32BridgeSnapshot(
  simulationSeconds: number,
  config: Story32BridgeMotionConfig = STORY32_BRIDGE_MOTION_CONFIG_DEV
): Story32BridgeSnapshot {
  const t = Number.isFinite(simulationSeconds) && simulationSeconds > 0 ? simulationSeconds : 0;
  const hold = finiteNonNegative(config.holdSeconds, STORY32_BRIDGE_HOLD_SECONDS_DEV);
  const travel = finitePositive(config.transitionSeconds, STORY32_BRIDGE_TRANSITION_SECONDS_DEV);
  const gap = finiteNonNegative(config.closedGapSeconds, STORY32_BRIDGE_CLOSED_GAP_SECONDS_DEV);
  const minWalk = Number.isFinite(config.walkableMinExtension)
    ? Math.min(1, Math.max(0, config.walkableMinExtension))
    : 1;
  const switchLength = hold + 2 * travel + gap;

  const cycleIndex = switchLength > 0 ? Math.floor(t / switchLength) : 0;
  const u = switchLength > 0 ? t - cycleIndex * switchLength : 0;
  const fromSide = cycleIndex % 2 === 0 ? config.initialOpenSide : otherSide(config.initialOpenSide);
  const toSide = otherSide(fromSide);

  let fromExt = 1;
  let toExt = 0;
  let fromPhase: Story32BridgePhase = 'open';
  let toPhase: Story32BridgePhase = 'closed';
  if (u < hold) {
    // from-side open, to-side closed
  } else if (u < hold + travel) {
    fromExt = travel > 0 ? 1 - (u - hold) / travel : 0;
    fromPhase = 'retracting';
  } else if (u < hold + travel + gap) {
    fromExt = 0;
    fromPhase = 'closed';
  } else {
    fromExt = 0;
    fromPhase = 'closed';
    toExt = travel > 0 ? Math.min(1, (u - hold - travel - gap) / travel) : 1;
    toPhase = 'extending';
  }

  const state = (extension: number, phase: Story32BridgePhase): Story32BridgeState => {
    const e = Math.min(1, Math.max(0, extension));
    return { extension: e, phase, walkable: e > 0 && e >= minWalk && phase !== 'closed' };
  };
  const from = state(fromExt, fromPhase);
  const to = state(toExt, toPhase);
  return {
    left: fromSide === 'left' ? from : to,
    right: fromSide === 'right' ? from : to,
    cycleIndex,
    fromSide,
    toSide,
    switchSeconds: u
  };
}
