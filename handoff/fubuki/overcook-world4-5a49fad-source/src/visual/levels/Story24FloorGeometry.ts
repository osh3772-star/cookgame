/**
 * Pure planar floor geometry and obstacle box builders for Story 2-4 ("스토리 2-4 · 광산 부리토 주방").
 * Evaluates actor walkability across the exact union of the left ledge, right ledge, and lower
 * wooden bridge (`Outer \ Chasm`) so junction transitions at `x = ±1.05` remain seamless without
 * spurious shrunk-rectangle gaps. All dimensions are `_DEV` authored values from `Story24KitchenLayout.ts`.
 */
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY24_BRIDGE_DEV,
  STORY24_LEFT_LEDGE_DEV,
  STORY24_MOVEMENT_BOUNDS_DEV,
  STORY24_RIGHT_LEDGE_DEV
} from './Story24KitchenLayout';

export interface Story24FloorRectXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY24_LEFT_FLOOR_RECT_DEV: Story24FloorRectXZ = {
  minX: Number((STORY24_LEFT_LEDGE_DEV.x - STORY24_LEFT_LEDGE_DEV.width * 0.5).toFixed(4)),
  maxX: Number((STORY24_LEFT_LEDGE_DEV.x + STORY24_LEFT_LEDGE_DEV.width * 0.5).toFixed(4)),
  minZ: Number((STORY24_LEFT_LEDGE_DEV.z - STORY24_LEFT_LEDGE_DEV.depth * 0.5).toFixed(4)),
  maxZ: Number((STORY24_LEFT_LEDGE_DEV.z + STORY24_LEFT_LEDGE_DEV.depth * 0.5).toFixed(4))
};

export const STORY24_RIGHT_FLOOR_RECT_DEV: Story24FloorRectXZ = {
  minX: Number((STORY24_RIGHT_LEDGE_DEV.x - STORY24_RIGHT_LEDGE_DEV.width * 0.5).toFixed(4)),
  maxX: Number((STORY24_RIGHT_LEDGE_DEV.x + STORY24_RIGHT_LEDGE_DEV.width * 0.5).toFixed(4)),
  minZ: Number((STORY24_RIGHT_LEDGE_DEV.z - STORY24_RIGHT_LEDGE_DEV.depth * 0.5).toFixed(4)),
  maxZ: Number((STORY24_RIGHT_LEDGE_DEV.z + STORY24_RIGHT_LEDGE_DEV.depth * 0.5).toFixed(4))
};

export const STORY24_BRIDGE_FLOOR_RECT_DEV: Story24FloorRectXZ = {
  minX: Number((STORY24_BRIDGE_DEV.x - STORY24_BRIDGE_DEV.width * 0.5).toFixed(4)),
  maxX: Number((STORY24_BRIDGE_DEV.x + STORY24_BRIDGE_DEV.width * 0.5).toFixed(4)),
  minZ: Number((STORY24_BRIDGE_DEV.z - STORY24_BRIDGE_DEV.depth * 0.5).toFixed(4)),
  maxZ: Number((STORY24_BRIDGE_DEV.z + STORY24_BRIDGE_DEV.depth * 0.5).toFixed(4))
};

/** Central open abyss between the two ledges and north of the lower wooden bridge (`x ∈ (-1.05, 1.05), z < 2.45`). */
export const STORY24_CENTER_CHASM_RECT_DEV: Story24FloorRectXZ = {
  minX: STORY24_LEFT_FLOOR_RECT_DEV.maxX,
  maxX: STORY24_RIGHT_FLOOR_RECT_DEV.minX,
  minZ: STORY24_MOVEMENT_BOUNDS_DEV.minZ,
  maxZ: STORY24_BRIDGE_FLOOR_RECT_DEV.minZ
};

export const STORY24_WALK_FOOTPRINT_RADIUS_DEV = 0.16;

const BOUNDARY_EPSILON = 1e-9;

function isPointInRect(x: number, z: number, rect: Story24FloorRectXZ): boolean {
  return (
    x >= rect.minX - BOUNDARY_EPSILON &&
    x <= rect.maxX + BOUNDARY_EPSILON &&
    z >= rect.minZ - BOUNDARY_EPSILON &&
    z <= rect.maxZ + BOUNDARY_EPSILON
  );
}

/** True when `(x, z)` lies inside any walkable piece of the two ledges or lower bridge. */
export function isStory24PointOnFloorUnion(x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return (
    isPointInRect(x, z, STORY24_LEFT_FLOOR_RECT_DEV) ||
    isPointInRect(x, z, STORY24_RIGHT_FLOOR_RECT_DEV) ||
    isPointInRect(x, z, STORY24_BRIDGE_FLOOR_RECT_DEV)
  );
}

/** Classifies a planar floor point by region (`'left' | 'right' | 'bridge'`) or `null` over chasm/outside bounds. */
export function sampleStory24FloorRegion(
  x: number,
  z: number
): 'left' | 'right' | 'bridge' | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (isPointInRect(x, z, STORY24_LEFT_FLOOR_RECT_DEV)) return 'left';
  if (isPointInRect(x, z, STORY24_RIGHT_FLOOR_RECT_DEV)) return 'right';
  if (isPointInRect(x, z, STORY24_BRIDGE_FLOOR_RECT_DEV)) return 'bridge';
  return null;
}

/**
 * Checks whether an actor disc of `radius` centered at `(x, z)` stays strictly inside the union
 * of `leftLedge ∪ rightLedge ∪ lowerBridge`. Because that union equals `outerBounds \ centerChasm`,
 * testing outer bounds inset plus circle-vs-chasm separation keeps bridge seams `x = ±1.05` open.
 */
export function isStory24PositionWalkable(
  x: number,
  z: number,
  radius = STORY24_WALK_FOOTPRINT_RADIUS_DEV
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) {
    return false;
  }
  if (radius === 0) {
    return isStory24PointOnFloorUnion(x, z);
  }
  const outer = STORY24_MOVEMENT_BOUNDS_DEV;
  if (
    x < outer.minX + radius - BOUNDARY_EPSILON ||
    x > outer.maxX - radius + BOUNDARY_EPSILON ||
    z < outer.minZ + radius - BOUNDARY_EPSILON ||
    z > outer.maxZ - radius + BOUNDARY_EPSILON
  ) {
    return false;
  }
  const chasm = STORY24_CENTER_CHASM_RECT_DEV;
  const closestX = Math.max(chasm.minX, Math.min(x, chasm.maxX));
  const closestZ = Math.max(chasm.minZ, Math.min(z, chasm.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const minDistSq = Math.max(0, radius - BOUNDARY_EPSILON) ** 2;
  return dx * dx + dz * dz >= minDistSq;
}

/** Builds an axis-aligned collider box centered on `(x, z)` with half-extents `(halfX, halfZ)`. */
export function createStory24StationColliderBox(
  id: string,
  x: number,
  z: number,
  halfX: number,
  halfZ: number
): StaticBoxXZ {
  return {
    id,
    minX: Number((x - halfX).toFixed(4)),
    maxX: Number((x + halfX).toFixed(4)),
    minZ: Number((z - halfZ).toFixed(4)),
    maxZ: Number((z + halfZ).toFixed(4))
  };
}
