/**
 * Story 3-3 independent orbiting ingredient crates (pure; no renderer/RAF/timers).
 *
 * Only the four ingredient-crate cells orbit around `STORY33_ORBIT_PIVOT_DEV` in two
 * counter-rotating pairs:
 * - Inner pair (`s33_crate_pepperoni`, `s33_crate_dough` at r = 0.7): clockwise in XZ
 *   (pepperoni N->E, dough S->W).
 * - Outer pair (`s33_crate_cheese`, `s33_crate_tomato` at r = 2.1): counter-clockwise in XZ
 *   (tomato E->N, cheese W->S).
 *
 * Central plate (`s33_plate_center`) and all four cardinal work pads (`s33_pad_*`) stay fixed.
 * Trigger rules and cadence durations are unmeasured DEV policy.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY33_GRID_STEP_DEV,
  STORY33_INNER_CRATE_OFFSETS_DEV,
  STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_ORBIT_PIVOT_DEV,
  STORY33_OUTER_CRATE_OFFSETS_DEV,
  STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV
} from './Story33KitchenLayout';

export type Story33OrbitRingId = 'inner' | 'outer';
export type Story33OrbitPhase = 'holding' | 'turning';

export interface Story33OrbitRingConfig {
  /** +1 = clockwise in XZ (N->E->S->W); -1 = counter-clockwise in XZ (E->N->W->S). */
  readonly directionSign: 1 | -1;
  readonly holdSeconds: number;
  readonly turnSeconds: number;
}

export interface Story33OrbitConfig {
  readonly inner: Story33OrbitRingConfig;
  readonly outer: Story33OrbitRingConfig;
}

export const STORY33_INNER_ORBIT_HOLD_SECONDS_DEV = 42;
export const STORY33_INNER_ORBIT_TURN_SECONDS_DEV = 4;
export const STORY33_OUTER_ORBIT_HOLD_SECONDS_DEV = 14;
export const STORY33_OUTER_ORBIT_TURN_SECONDS_DEV = 4;
export const STORY33_ORBIT_TIMINGS_UNMEASURED = true as const;

export const STORY33_ORBIT_CONFIG_DEV: Story33OrbitConfig = {
  inner: {
    directionSign: 1,
    holdSeconds: STORY33_INNER_ORBIT_HOLD_SECONDS_DEV,
    turnSeconds: STORY33_INNER_ORBIT_TURN_SECONDS_DEV
  },
  outer: {
    directionSign: -1,
    holdSeconds: STORY33_OUTER_ORBIT_HOLD_SECONDS_DEV,
    turnSeconds: STORY33_OUTER_ORBIT_TURN_SECONDS_DEV
  }
};

export interface Story33OrbitRingState {
  readonly ring: Story33OrbitRingId;
  readonly angleRad: number;
  readonly phase: Story33OrbitPhase;
  readonly quarterTurnIndex: number;
  readonly turnProgress: number;
  readonly cycleSeconds: number;
  readonly directionSign: 1 | -1;
  readonly radius: number;
}

export interface Story33OrbitCratePose {
  readonly stationId: string;
  readonly ring: Story33OrbitRingId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly angleRad: number;
  readonly deltaX: number;
  readonly deltaZ: number;
}

export interface Story33OrbitSnapshot {
  readonly simSeconds: number;
  readonly inner: Story33OrbitRingState;
  readonly outer: Story33OrbitRingState;
  readonly crates: Readonly<Record<string, Story33OrbitCratePose>>;
  readonly orderedCrates: readonly Story33OrbitCratePose[];
}

const QUARTER_TURN_RAD = Math.PI * 0.5;
const CRATE_HALF_XZ_DEV = STORY33_GRID_STEP_DEV * 0.5;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smooth01(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function finiteNonNegative(value: number, fallback: number): number {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function finitePositive(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function computeRingState(
  ring: Story33OrbitRingId,
  radius: number,
  simSeconds: number,
  config: Story33OrbitRingConfig
): Story33OrbitRingState {
  const hold = finiteNonNegative(
    config.holdSeconds,
    ring === 'inner' ? STORY33_INNER_ORBIT_HOLD_SECONDS_DEV : STORY33_OUTER_ORBIT_HOLD_SECONDS_DEV
  );
  const turn = finitePositive(
    config.turnSeconds,
    ring === 'inner' ? STORY33_INNER_ORBIT_TURN_SECONDS_DEV : STORY33_OUTER_ORBIT_TURN_SECONDS_DEV
  );
  const cycleLength = hold + turn;
  const completedTurns = cycleLength > 0 ? Math.floor(simSeconds / cycleLength) : 0;
  const cycleSeconds = cycleLength > 0 ? simSeconds - completedTurns * cycleLength : 0;

  let phase: Story33OrbitPhase = 'holding';
  let turnProgress = 0;
  if (cycleSeconds >= hold) {
    phase = 'turning';
    turnProgress = smooth01((cycleSeconds - hold) / turn);
  }

  const totalQuarterTurns = completedTurns + turnProgress;
  const angleRad = config.directionSign * totalQuarterTurns * QUARTER_TURN_RAD;

  return {
    ring,
    angleRad,
    phase,
    quarterTurnIndex: completedTurns,
    turnProgress,
    cycleSeconds,
    directionSign: config.directionSign,
    radius
  };
}

function rotateCrateOffset(
  stationId: string,
  ring: Story33OrbitRingId,
  offsetX: number,
  offsetZ: number,
  angleRad: number,
  prevCrate?: Story33OrbitCratePose
): Story33OrbitCratePose {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const x = round4(STORY33_ORBIT_PIVOT_DEV.x + offsetX * cos - offsetZ * sin);
  const z = round4(STORY33_ORBIT_PIVOT_DEV.z + offsetX * sin + offsetZ * cos);
  return {
    stationId,
    ring,
    x,
    y: STORY33_ORBIT_PIVOT_DEV.y,
    z,
    angleRad,
    deltaX: prevCrate ? x - prevCrate.x : 0,
    deltaZ: prevCrate ? z - prevCrate.z : 0
  };
}

/**
 * Pure evaluator of Story 3-3's two counter-rotating ingredient-crate rings at `simSeconds`.
 * Crate bodies stay upright (`rotationY = 0`); only planar `(x, z)` translates on the circle.
 */
export function getStory33OrbitSnapshot(
  simSeconds: number,
  config: Story33OrbitConfig = STORY33_ORBIT_CONFIG_DEV,
  prevSnapshot?: Story33OrbitSnapshot
): Story33OrbitSnapshot {
  const t = Number.isFinite(simSeconds) && simSeconds > 0 ? simSeconds : 0;
  const inner = computeRingState('inner', STORY33_INNER_CRATE_ORBIT_RADIUS_DEV, t, config.inner);
  const outer = computeRingState('outer', STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV, t, config.outer);

  const orderedCrates: Story33OrbitCratePose[] = [];
  const crates: Record<string, Story33OrbitCratePose> = {};

  for (const offset of STORY33_INNER_CRATE_OFFSETS_DEV) {
    const pose = rotateCrateOffset(
      offset.stationId,
      'inner',
      offset.x,
      offset.z,
      inner.angleRad,
      prevSnapshot?.crates[offset.stationId]
    );
    orderedCrates.push(pose);
    crates[pose.stationId] = pose;
  }

  for (const offset of STORY33_OUTER_CRATE_OFFSETS_DEV) {
    const pose = rotateCrateOffset(
      offset.stationId,
      'outer',
      offset.x,
      offset.z,
      outer.angleRad,
      prevSnapshot?.crates[offset.stationId]
    );
    orderedCrates.push(pose);
    crates[pose.stationId] = pose;
  }

  return {
    simSeconds: t,
    inner,
    outer,
    crates,
    orderedCrates
  };
}

/** Single-clock simulation controller for Story 3-3 ingredient crate orbits. */
export class Story33IngredientOrbit {
  private simSeconds = 0;
  private snapshot: Story33OrbitSnapshot;
  private readonly config: Story33OrbitConfig;

  constructor(config: Story33OrbitConfig = STORY33_ORBIT_CONFIG_DEV) {
    this.config = config;
    this.snapshot = getStory33OrbitSnapshot(0, this.config);
  }

  reset(): Story33OrbitSnapshot {
    this.simSeconds = 0;
    this.snapshot = getStory33OrbitSnapshot(0, this.config);
    return this.snapshot;
  }

  update(dtSec: number): Story33OrbitSnapshot {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return this.snapshot;
    }
    this.simSeconds += dtSec;
    this.snapshot = getStory33OrbitSnapshot(this.simSeconds, this.config, this.snapshot);
    return this.snapshot;
  }

  getSnapshot(simSecondsOverride?: number): Story33OrbitSnapshot {
    if (simSecondsOverride !== undefined) {
      return getStory33OrbitSnapshot(simSecondsOverride, this.config);
    }
    return this.snapshot;
  }

  getSimulationSeconds(): number {
    return this.simSeconds;
  }
}

/**
 * Projects base Story 3-3 station placements through the current orbit snapshot so visual
 * anchors, simulation work points, and crate interaction targets use one transform source.
 */
export function story33StationsWithOrbit(
  baseStations: readonly Kitchen34StationPlacement[],
  snapshot: Story33OrbitSnapshot
): Kitchen34StationPlacement[] {
  return baseStations.map((station) => {
    const crate = snapshot.crates[station.stationId];
    if (!crate) {
      return station;
    }
    const position: Vec3Tuple = [crate.x, crate.y, crate.z];
    const workPoint: Vec3Tuple = [crate.x, station.workPoint[1], crate.z];
    return {
      ...station,
      position,
      workPoint
    };
  });
}

/**
 * Computes upright axis-aligned obstacle boxes for the four orbiting crates from the same
 * snapshot used for rendering and work points.
 */
export function story33OrbitCollisionBoxes(
  baseMovingBoxes: readonly StaticBoxXZ[],
  snapshot: Story33OrbitSnapshot
): StaticBoxXZ[] {
  return baseMovingBoxes.map((box) => {
    const crate = snapshot.crates[box.id];
    if (!crate) {
      return box;
    }
    const halfX = Math.max(CRATE_HALF_XZ_DEV, (box.maxX - box.minX) * 0.5);
    const halfZ = Math.max(CRATE_HALF_XZ_DEV, (box.maxZ - box.minZ) * 0.5);
    return {
      id: box.id,
      minX: round4(crate.x - halfX),
      maxX: round4(crate.x + halfX),
      minZ: round4(crate.z - halfZ),
      maxZ: round4(crate.z + halfZ)
    };
  });
}
