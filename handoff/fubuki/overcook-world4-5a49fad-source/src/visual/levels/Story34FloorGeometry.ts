import type { StaticBoxXZ } from '../movement/MovementController';
import { STORY34_COLLISION_BOXES } from './Story34KitchenCourse';
import {
  STORY34_CENTER_FLOOR_DEV,
  STORY34_CENTER_WALLS_DEV,
  STORY34_LEFT_FLOOR_SLABS_DEV,
  STORY34_MOVEMENT_BOUNDS_DEV,
  STORY34_RIGHT_FLOOR_SLABS_DEV,
  type Story34FloorRectDev,
  type Story34RegionId
} from './Story34KitchenLayout';

export interface Story34PositionXZ {
  readonly x: number;
  readonly z: number;
}

export interface Story34MovementBoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY34_FLOOR_RECTS_BY_REGION_DEV: Readonly<
  Record<Story34RegionId, readonly Story34FloorRectDev[]>
> = {
  left: STORY34_LEFT_FLOOR_SLABS_DEV,
  center: [STORY34_CENTER_FLOOR_DEV],
  right: STORY34_RIGHT_FLOOR_SLABS_DEV
};

/** Source geometry and heights are authored DEV values; no floor connects across the south gap. */
export const STORY34_WALL_BOXES_DEV: readonly StaticBoxXZ[] = STORY34_CENTER_WALLS_DEV;
export const STORY34_ACTIVE_STATION_BOXES_DEV: readonly StaticBoxXZ[] = STORY34_COLLISION_BOXES;
export const STORY34_STATIC_OBSTACLES_DEV: readonly StaticBoxXZ[] = [
  ...STORY34_ACTIVE_STATION_BOXES_DEV,
  ...STORY34_WALL_BOXES_DEV
];
export const STORY34_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
export const STORY34_CHEF_COLLIDER_RADIUS_DEV = 0.3;
export const STORY34_GROUND_ITEM_HEIGHT_TOLERANCE_DEV = 0.18;
export const STORY34_MOVEMENT_MAX_SUBSTEP_DEV = 0.12;

const EPS = 1e-9;
const FOOTPRINT_SAMPLES = 16;
const MAX_MOVEMENT_SUBSTEPS = 512;
const REGIONS: readonly Story34RegionId[] = ['left', 'center', 'right'];

interface FloorCandidate {
  readonly region: Story34RegionId;
  readonly y: number;
}

function isWithinSharedBounds(x: number, z: number): boolean {
  return (
    x >= STORY34_MOVEMENT_BOUNDS_DEV.minX - EPS &&
    x <= STORY34_MOVEMENT_BOUNDS_DEV.maxX + EPS &&
    z >= STORY34_MOVEMENT_BOUNDS_DEV.minZ - EPS &&
    z <= STORY34_MOVEMENT_BOUNDS_DEV.maxZ + EPS
  );
}

function isInsideRect(x: number, z: number, rect: Story34FloorRectDev): boolean {
  return (
    x >= rect.minX - EPS &&
    x <= rect.maxX + EPS &&
    z >= rect.minZ - EPS &&
    z <= rect.maxZ + EPS
  );
}

function floorCandidatesAt(
  x: number,
  z: number,
  regionFilter?: Story34RegionId
): readonly FloorCandidate[] {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !isWithinSharedBounds(x, z)) return [];
  const candidates: FloorCandidate[] = [];
  for (const region of REGIONS) {
    if (regionFilter && region !== regionFilter) continue;
    const rect = STORY34_FLOOR_RECTS_BY_REGION_DEV[region].find((item) =>
      isInsideRect(x, z, item)
    );
    if (rect) candidates.push({ region, y: rect.y });
  }
  return candidates;
}

/** Returns the matching region; at overlapping region boundaries, the higher authored floor wins. */
export function sampleStory34FloorRegion(
  x: number,
  z: number,
  currentRegion?: Story34RegionId
): Story34RegionId | null {
  const candidates = floorCandidatesAt(x, z, currentRegion);
  let best: FloorCandidate | null = null;
  for (const candidate of candidates) {
    if (!best || candidate.y > best.y) best = candidate;
  }
  return best?.region ?? null;
}

/** Returns floor height at XZ, optionally restricted to the chef's current region. */
export function story34FloorHeightAt(
  x: number,
  z: number,
  currentRegion?: Story34RegionId
): number | null {
  const candidates = floorCandidatesAt(x, z, currentRegion);
  let height: number | null = null;
  for (const candidate of candidates) {
    height = height === null ? candidate.y : Math.max(height, candidate.y);
  }
  return height;
}

export function isStory34PointOnFloor(
  x: number,
  z: number,
  currentRegion?: Story34RegionId
): boolean {
  return story34FloorHeightAt(x, z, currentRegion) !== null;
}

/** A circular chef footprint stays on the union of slabs in one region, without a seam at joins. */
export function isStory34PositionWalkable(
  x: number,
  z: number,
  currentRegion: Story34RegionId,
  radius = STORY34_WALK_FOOTPRINT_RADIUS_DEV
): boolean {
  if (
    !Number.isFinite(radius) ||
    radius < 0 ||
    sampleStory34FloorRegion(x, z, currentRegion) === null
  ) {
    return false;
  }
  if (radius === 0) return true;
  for (let i = 0; i < FOOTPRINT_SAMPLES; i += 1) {
    const angle = (i / FOOTPRINT_SAMPLES) * Math.PI * 2;
    if (
      sampleStory34FloorRegion(
        x + Math.cos(angle) * radius,
        z + Math.sin(angle) * radius,
        currentRegion
      ) === null
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Selects a floor height near an item's reference Y, preventing a ground item from snapping
 * between the Y0 wings and the raised Y0.7 centre at shared XZ boundaries.
 */
export function story34GroundItemSupportHeightAt(
  x: number,
  z: number,
  referenceY: number,
  currentRegion?: Story34RegionId,
  heightTolerance = STORY34_GROUND_ITEM_HEIGHT_TOLERANCE_DEV
): number | null {
  if (
    !Number.isFinite(referenceY) ||
    !Number.isFinite(heightTolerance) ||
    heightTolerance < 0
  ) {
    return null;
  }
  let bestHeight: number | null = null;
  let bestDifference = Infinity;
  for (const candidate of floorCandidatesAt(x, z, currentRegion)) {
    const difference = Math.abs(candidate.y - referenceY);
    if (difference < bestDifference) {
      bestDifference = difference;
      bestHeight = candidate.y;
    }
  }
  return bestDifference <= heightTolerance ? bestHeight : null;
}

export function isStory34GroundItemSupported(
  x: number,
  y: number,
  z: number,
  currentRegion?: Story34RegionId
): boolean {
  return story34GroundItemSupportHeightAt(x, z, y, currentRegion) !== null;
}

function overlapsCircleBox(
  x: number,
  z: number,
  radius: number,
  box: StaticBoxXZ
): boolean {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  if (radius === 0) return dx === 0 && dz === 0;
  return dx * dx + dz * dz < radius * radius - EPS;
}

function isUsableMovementPoint(
  x: number,
  z: number,
  region: Story34RegionId,
  radius: number,
  stationBoxes: readonly StaticBoxXZ[],
  wallBoxes: readonly StaticBoxXZ[]
): boolean {
  if (!isStory34PositionWalkable(x, z, region, radius)) return false;
  for (const box of stationBoxes) {
    if (overlapsCircleBox(x, z, radius, box)) return false;
  }
  for (const box of wallBoxes) {
    if (overlapsCircleBox(x, z, radius, box)) return false;
  }
  return true;
}

/**
 * Resolves a desired planar move by small axis-separated steps. It only accepts points on
 * `currentRegion` and never clamps or transfers an actor onto another region or across the chasm.
 */
export function resolveStory34MovementInRegion(
  current: Story34PositionXZ,
  desired: Story34PositionXZ,
  currentRegion: Story34RegionId,
  radius = STORY34_CHEF_COLLIDER_RADIUS_DEV,
  stationBoxes: readonly StaticBoxXZ[] = STORY34_ACTIVE_STATION_BOXES_DEV,
  wallBoxes: readonly StaticBoxXZ[] = STORY34_WALL_BOXES_DEV
): Story34PositionXZ {
  if (
    !Number.isFinite(current.x) ||
    !Number.isFinite(current.z) ||
    !Number.isFinite(desired.x) ||
    !Number.isFinite(desired.z) ||
    !Number.isFinite(radius) ||
    radius < 0 ||
    !isUsableMovementPoint(
      current.x,
      current.z,
      currentRegion,
      radius,
      stationBoxes,
      wallBoxes
    )
  ) {
    return { x: current.x, z: current.z };
  }

  let x = current.x;
  let z = current.z;
  const dx = desired.x - current.x;
  const dz = desired.z - current.z;
  const stepCount = Math.min(
    MAX_MOVEMENT_SUBSTEPS,
    Math.max(1, Math.ceil(Math.hypot(dx, dz) / STORY34_MOVEMENT_MAX_SUBSTEP_DEV))
  );
  const stepX = dx / stepCount;
  const stepZ = dz / stepCount;

  for (let step = 0; step < stepCount; step += 1) {
    const nextX = x + stepX;
    if (isUsableMovementPoint(nextX, z, currentRegion, radius, stationBoxes, wallBoxes)) {
      x = nextX;
    }
    const nextZ = z + stepZ;
    if (isUsableMovementPoint(x, nextZ, currentRegion, radius, stationBoxes, wallBoxes)) {
      z = nextZ;
    }
  }
  return { x, z };
}
