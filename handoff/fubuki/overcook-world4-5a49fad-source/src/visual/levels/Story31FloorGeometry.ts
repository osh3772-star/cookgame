/**
 * Story 3-1 elevated floor geometry (pure). One height function serves chef feet, carried items
 * (they ride the chef), floor-item rendering, station reach and walkability:
 *
 * - Flat slabs at a fixed height (lower kitchen Y0, upper service tiles Y0.7 DEV).
 * - Ramps (the central north stairs) whose height runs linearly along Z between two ends.
 * - A chef footprint is walkable only when every rim sample lies on floor whose height is within
 *   `STORY31_STEP_TOLERANCE_DEV` of the centre's height. Crossing the 0.7 level change therefore
 *   only works on the stairs (continuous height); walls/edges between levels block by themselves,
 *   so horizontal distance alone never passes through the upper area.
 *
 * Values are DEV; no fall/respawn or moving-floor behaviour is introduced here.
 */

import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import { STORY31_COLLISION_BOXES, STORY31_STATIONS } from './Story31KitchenCourse';
import {
  STORY31_MAIN_FLOOR_SLABS_DEV,
  STORY31_SERVICE_FLOOR_DEV,
  STORY31_STAIRS_DEV
} from './Story31KitchenLayout';

export interface Story31FloorSlab {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly y: number;
}

export interface Story31FloorRamp {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly yAtMinZ: number;
  readonly yAtMaxZ: number;
}

export interface Story31FloorSpec {
  readonly slabs: readonly Story31FloorSlab[];
  readonly ramps: readonly Story31FloorRamp[];
}

/** Largest height difference across one chef footprint (stairs are continuous, ledges are 0.7). */
export const STORY31_STEP_TOLERANCE_DEV = 0.25;
/** A station is reachable only from floor within this height of its base. */
export const STORY31_REACH_HEIGHT_TOLERANCE_DEV = 0.35;
export const STORY31_WALK_FOOTPRINT_RADIUS_DEV = 0.16;

const EPS = 1e-9;
const RIM_SAMPLES = 12;

function inside(x: number, z: number, r: { minX: number; maxX: number; minZ: number; maxZ: number }): boolean {
  return x >= r.minX - EPS && x <= r.maxX + EPS && z >= r.minZ - EPS && z <= r.maxZ + EPS;
}

/** Centre-form rectangle (`x, z, width, depth`) to bounds. */
export function story31RectBounds(r: { x: number; z: number; width: number; depth: number }): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  return { minX: r.x - r.width / 2, maxX: r.x + r.width / 2, minZ: r.z - r.depth / 2, maxZ: r.z + r.depth / 2 };
}

/** Floor height at (x, z), or `null` off the floor. Ramps win over slabs they overlap. */
export function story31FloorHeightAt(spec: Story31FloorSpec, x: number, z: number): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (const ramp of spec.ramps) {
    if (!inside(x, z, ramp)) continue;
    const span = ramp.maxZ - ramp.minZ;
    const k = span > EPS ? Math.min(1, Math.max(0, (z - ramp.minZ) / span)) : 0;
    return ramp.yAtMinZ + (ramp.yAtMaxZ - ramp.yAtMinZ) * k;
  }
  let best: number | null = null;
  for (const slab of spec.slabs) {
    if (inside(x, z, slab)) best = best === null ? slab.y : Math.max(best, slab.y);
  }
  return best;
}

/** Chef footprint on one continuous-height surface. */
export function isStory31PositionWalkable(
  spec: Story31FloorSpec,
  x: number,
  z: number,
  radius = STORY31_WALK_FOOTPRINT_RADIUS_DEV
): boolean {
  const centre = story31FloorHeightAt(spec, x, z);
  if (centre === null) return false;
  const r = Math.max(0, radius - EPS);
  for (let k = 0; k < RIM_SAMPLES && r > 0; k += 1) {
    const a = (k / RIM_SAMPLES) * Math.PI * 2;
    const h = story31FloorHeightAt(spec, x + Math.cos(a) * r, z + Math.sin(a) * r);
    if (h === null || Math.abs(h - centre) > STORY31_STEP_TOLERANCE_DEV) return false;
  }
  return true;
}

/** Whether a chef standing at floor height `chefY` can use a station whose base is at `stationBaseY`. */
export function isStory31StationReachable(chefY: number, stationBaseY: number): boolean {
  return Math.abs(chefY - stationBaseY) <= STORY31_REACH_HEIGHT_TOLERANCE_DEV;
}

// ---------------------------------------------------------------------------------------------
// Story 3-1 binding: shared Layout floors/stairs + confirmed service stations.
// ---------------------------------------------------------------------------------------------

/** Lower kitchen slabs Y0, upper service tiles Y0.7, stairs rising from main (z = maxZ) to service (z = minZ). */
export const STORY31_FLOOR_SPEC_DEV: Story31FloorSpec = {
  slabs: [
    ...STORY31_MAIN_FLOOR_SLABS_DEV.map((slab) => ({ id: slab.id, ...story31RectBounds(slab), y: slab.y })),
    { id: 's31_service_floor', ...story31RectBounds(STORY31_SERVICE_FLOOR_DEV), y: STORY31_SERVICE_FLOOR_DEV.y }
  ],
  ramps: [
    {
      id: 's31_stairs',
      minX: STORY31_STAIRS_DEV.minX,
      maxX: STORY31_STAIRS_DEV.maxX,
      minZ: STORY31_STAIRS_DEV.minZ,
      maxZ: STORY31_STAIRS_DEV.maxZ,
      yAtMinZ: STORY31_STAIRS_DEV.northY,
      yAtMaxZ: STORY31_STAIRS_DEV.southY
    }
  ]
};

/** All interactive stations incl. the confirmed serving hatch and purple dirty-plate return. */
export const STORY31_ACTIVE_STATIONS: readonly Kitchen34StationPlacement[] = STORY31_STATIONS;
export const STORY31_ACTIVE_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY31_COLLISION_BOXES;
