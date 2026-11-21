// Story 4-1 traffic lights (signals) visual: shared lane schedules and light
// positions, with DEV lead/clear times and frozen simulation time.
// NOTE: signals are decor/HUD only - vehicles ignore the light state and always follow their lane schedule (no coupling; decided 2026-11-19).
//
// Public API:
//   export function sampleStory41TrafficLights(elapsedSeconds: number): Story41TrafficLightState
//
// Data sources:
//   - Shared lane schedules and light positions: Story41KitchenCourse
//   - DEV lead/clear times (not measured from source; mark as DEV)
//   - Frozen simulation time support (set frozenSeconds externally, or pass
//     a frozen time into the function)

import {
  STORY41_TRAFFIC_LIGHT_POSITIONS_DEV,
} from './Story41KitchenCourse';

/** Shipped Story 4-1 traffic signal GLB asset URL. */
export const STORY41_TRAFFIC_LIGHT_GLB_URL = '/assets/sets/map-tools-v0.1/story41-traffic-signal.glb';

/** Contract root node name in story41-traffic-signal.glb. */
export const STORY41_TRAFFIC_LIGHT_ROOT_NAME = 'S41_TrafficSignal';

/** Node names for signal lamps in story41-traffic-signal.glb. */
export const STORY41_TRAFFIC_LIGHT_LENS_NODES = {
  red: 'S41_Lens_red',
  amber: 'S41_Lens_amber',
  green: 'S41_Lens_green',
} as const;

/** Measured AABB for story41-traffic-signal.glb in authored coordinates. */
export const STORY41_TRAFFIC_LIGHT_AABB = {
  min: [-0.1525, 0.0, -0.1085] as const,
  max: [0.1525, 1.8825, 0.213] as const,
  dimensions: [0.305, 1.8825, 0.3215] as const,
} as const;

/** Minimum clearance between traffic light bounding box and vehicle lane boundary (meters). */
export const STORY41_TRAFFIC_LIGHT_LANE_CLEARANCE_METERS = 1.0675;

export type Story41TrafficLightState = {
  /** Signal display only ('green'/'red'); vehicles ignore the light state and always follow their lane schedule. */
  northbound: 'green' | 'red';
  southbound: 'green' | 'red';
  /** 0..1 progress through the current phase (1 = at end of green or red). */
  phaseProgress: number;
  /** Seconds remaining in the current phase. */
  phaseRemainingSeconds: number;
  /** Total cycle length in seconds. */
  cycleSeconds: number;
  /** Current phase duration in seconds (green or red, whichever is current). */
  currentPhaseSeconds: number;
};

/** DEV lead/clear times (not measured from source; mark as DEV). */
export const STORY41_TRAFFIC_LIGHT_TIMING_DEV = {
  /** Northbound green duration (seconds). */
  northboundLeadSeconds: 8.4,
  /** Northbound red (clear) duration (seconds). */
  northboundClearSeconds: 8.8,
  /** Southbound green duration (seconds). */
  southboundLeadSeconds: 8.8,
  /** Southbound red (clear) duration (seconds). */
  southboundClearSeconds: 8.4,
  status: 'authored DEV schedule; source timing unmeasured' as const,
} as const;

/** Shared position data from Story41KitchenCourse (read-only). */
export const STORY41_TRAFFIC_LIGHT_POSITIONS = STORY41_TRAFFIC_LIGHT_POSITIONS_DEV;

/** Frozen simulation time (seconds). Null means use the live clock. */
let _frozenSeconds: number | null = null;

/**
 * Set the frozen simulation time for traffic-light computation.
 * Pass a finite non-negative number to freeze at that time, or null to resume.
 * Frozen time is shared across all callers of sampleStory41TrafficLights.
 */
export function setTrafficLightFrozenSeconds(seconds: number | null): void {
  _frozenSeconds = seconds;
}

/**
 * Compute the current state of both Story 4-1 traffic lights from simulation time.
 *
 * Northbound (green, bottom→top) and southbound (blue, top→bottom) alternate on
 * the shared road. Lead = green duration, clear = red duration (DEV values).
 *
 * @param elapsedSeconds - Current simulation time in seconds. If a frozen
 *   second was set via setTrafficLightFrozenSeconds, that frozen time is used
 *   instead of the live clock.
 * @returns The current traffic-light state for both directions.
 */
export function sampleStory41TrafficLights(elapsedSeconds: number): Story41TrafficLightState {
  // Use frozen time if a frozen clock is set, otherwise use the caller's elapsed time.
  const time = _frozenSeconds ?? elapsedSeconds;

  // Both figures are DEV lead/clear times; cycle = greenNorth + redSouth (since
  // lights alternate, northbound green starts at 0, southbound green starts at
  // northboundLead, etc.)
  const northboundLead = STORY41_TRAFFIC_LIGHT_TIMING_DEV.northboundLeadSeconds;
  const southboundLead = STORY41_TRAFFIC_LIGHT_TIMING_DEV.southboundLeadSeconds;

  // Cycle: northbound green (lead) → southbound green (lead) → repeat.
  // Northbound gets green first (0..northboundLead), then southbound (northboundLead..cycle).
  const cycle = northboundLead + southboundLead;
  const timeInCycle = ((time % cycle) + cycle) % cycle;

  let northbound: 'green' | 'red';
  let southbound: 'green' | 'red';
  let phaseProgress: number;
  let phaseRemainingSeconds: number;
  let currentPhaseSeconds: number;

  if (timeInCycle < northboundLead) {
    // Northbound green, southbound red.
    northbound = 'green';
    southbound = 'red';
    phaseProgress = timeInCycle / northboundLead;
    currentPhaseSeconds = northboundLead;
    phaseRemainingSeconds = Math.max(0, northboundLead - timeInCycle);
  } else {
    // Southbound green, northbound red.
    northbound = 'red';
    southbound = 'green';
    const offsetIntoSouth = timeInCycle - northboundLead;
    phaseProgress = offsetIntoSouth / southboundLead;
    currentPhaseSeconds = southboundLead;
    phaseRemainingSeconds = Math.max(0, southboundLead - offsetIntoSouth);
  }

  return {
    northbound,
    southbound,
    phaseProgress: Math.min(1, Math.max(0, phaseProgress)),
    phaseRemainingSeconds: Math.max(0, phaseRemainingSeconds),
    cycleSeconds: cycle,
    currentPhaseSeconds,
  };
}
