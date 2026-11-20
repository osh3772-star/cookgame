/**
 * Pure simulation-time turntable kinematics & coordinate transforms for Story 2-6
 * ("스토리 2-6 · 회전 광산 버거 주방"). Consumes only shared pivot/radius constants from
 * `Story26KitchenLayout.ts` with zero Three.js, DOM, timer, or RAF dependencies.
 *
 * Cycle hold/turn durations and +pi/2 angular step are explicit `_DEV` authoring values
 * (NOT measured retail period, speed, or multi-cycle direction rules).
 */
import {
  STORY26_TURNTABLE_PIVOT_DEV,
  STORY26_TURNTABLE_RADIUS_DEV
} from './Story26KitchenLayout';

export const STORY26_TURNTABLE_HOLD_SECONDS_DEV = 22;
export const STORY26_TURNTABLE_TURN_SECONDS_DEV = 8;
export const STORY26_TURNTABLE_CYCLE_SECONDS_DEV =
  STORY26_TURNTABLE_HOLD_SECONDS_DEV + STORY26_TURNTABLE_TURN_SECONDS_DEV;
export const STORY26_TURNTABLE_STEP_YAW_RAD_DEV = Math.PI / 2;
export const STORY26_TURNTABLE_INITIAL_YAW_RAD_DEV = 0;
export const STORY26_TURNTABLE_RIDER_EPSILON_DEV = 1e-6;

export interface Story26TurntableConfig {
  readonly holdSeconds: number;
  readonly turnSeconds: number;
  readonly stepYawRadians: number;
  readonly initialYawRadians: number;
}

export const STORY26_TURNTABLE_CONFIG_DEV: Story26TurntableConfig = {
  holdSeconds: STORY26_TURNTABLE_HOLD_SECONDS_DEV,
  turnSeconds: STORY26_TURNTABLE_TURN_SECONDS_DEV,
  stepYawRadians: STORY26_TURNTABLE_STEP_YAW_RAD_DEV,
  initialYawRadians: STORY26_TURNTABLE_INITIAL_YAW_RAD_DEV
};

export type Story26TurntablePhase = 'holding' | 'turning';

export interface Story26TurntableSnapshot {
  readonly yawRadians: number;
  readonly phase: Story26TurntablePhase;
  readonly cycleIndex: number;
  readonly progress: number;
}

export interface Story26PointXZ {
  readonly x: number;
  readonly z: number;
}

/**
 * Evaluates cumulative continuous turntable angle & phase at `simulationSeconds`.
 * Negative or non-finite timestamps normalize safely to `0`. Angles accumulate smoothly across
 * cycles without wrapping back across `2 * Math.PI`.
 */
export function getStory26TurntableSnapshot(
  simulationSeconds: number
): Story26TurntableSnapshot {
  const safeTime =
    Number.isFinite(simulationSeconds) && simulationSeconds > 0 ? simulationSeconds : 0;
  const hold = STORY26_TURNTABLE_HOLD_SECONDS_DEV;
  const turn = STORY26_TURNTABLE_TURN_SECONDS_DEV;
  const cycleLength = STORY26_TURNTABLE_CYCLE_SECONDS_DEV;

  const cycleIndex = Math.floor(safeTime / cycleLength);
  const inCycle = Math.max(0, safeTime - cycleIndex * cycleLength);
  const baseYaw =
    STORY26_TURNTABLE_INITIAL_YAW_RAD_DEV + cycleIndex * STORY26_TURNTABLE_STEP_YAW_RAD_DEV;

  if (inCycle < hold) {
    return {
      yawRadians: baseYaw,
      phase: 'holding',
      cycleIndex,
      progress: 0
    };
  }

  const progress = Math.min(1, Math.max(0, (inCycle - hold) / turn));
  return {
    yawRadians: baseYaw + progress * STORY26_TURNTABLE_STEP_YAW_RAD_DEV,
    phase: 'turning',
    cycleIndex,
    progress
  };
}

/** Rotates pivot-local `(x, z)` by Three.js `+Y` yaw and translates into world XZ. */
export function story26LocalToWorldXZ(
  x: number,
  z: number,
  yawRadians: number
): Story26PointXZ {
  const safeX = Number.isFinite(x) ? x : 0;
  const safeZ = Number.isFinite(z) ? z : 0;
  const safeYaw = Number.isFinite(yawRadians) ? yawRadians : 0;
  const cos = Math.cos(safeYaw);
  const sin = Math.sin(safeYaw);
  return {
    x: STORY26_TURNTABLE_PIVOT_DEV.x + safeX * cos + safeZ * sin,
    z: STORY26_TURNTABLE_PIVOT_DEV.z - safeX * sin + safeZ * cos
  };
}

/** Inverse of `story26LocalToWorldXZ`: subtracts shared Layout pivot then un-rotates `+Y` yaw. */
export function story26WorldToLocalXZ(
  x: number,
  z: number,
  yawRadians: number
): Story26PointXZ {
  const safeX = Number.isFinite(x) ? x : 0;
  const safeZ = Number.isFinite(z) ? z : 0;
  const safeYaw = Number.isFinite(yawRadians) ? yawRadians : 0;
  const dx = safeX - STORY26_TURNTABLE_PIVOT_DEV.x;
  const dz = safeZ - STORY26_TURNTABLE_PIVOT_DEV.z;
  const cos = Math.cos(safeYaw);
  const sin = Math.sin(safeYaw);
  return {
    x: dx * cos - dz * sin,
    z: dx * sin + dz * cos
  };
}

/** True only when a circle of `footprintRadius >= 0` centered at `(x, z)` fits inside the turntable disc. */
export function isStory26TurntableRider(
  x: number,
  z: number,
  footprintRadius = 0
): boolean {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    !Number.isFinite(footprintRadius) ||
    footprintRadius < 0 ||
    STORY26_TURNTABLE_RADIUS_DEV <= 0
  ) {
    return false;
  }
  const dx = x - STORY26_TURNTABLE_PIVOT_DEV.x;
  const dz = z - STORY26_TURNTABLE_PIVOT_DEV.z;
  return (
    Math.hypot(dx, dz) + footprintRadius <=
    STORY26_TURNTABLE_RADIUS_DEV + STORY26_TURNTABLE_RIDER_EPSILON_DEV
  );
}
