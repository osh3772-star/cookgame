/**
 * Pure planar floor geometry for Story 2-5 ("광산 교차 주방"): the two fixed kitchen ledges from the
 * shared `Story25KitchenLayout.ts` plus whatever connecting passage pieces the course gimmick
 * currently provides. The passage's extent/motion is NOT decided here: callers pass the current
 * passage rectangles (none until the final observation is connected). All dimensions are `_DEV`.
 *
 * Walkability tests an actor disc against the union of rectangles by sampling its rim, so pieces
 * that touch or overlap form seamless joints (no per-rectangle shrink, no fake gaps at seams).
 */
import type { IslandPlanarPose } from './IslandRiderTransport';
import { STORY25_CART_TRACK_Z_DEV } from './Story25KitchenCourse';
import { STORY25_LEFT_LEDGE_DEV, STORY25_RIGHT_LEDGE_DEV } from './Story25KitchenLayout';

export interface Story25FloorRectXZ {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

interface LedgeLike {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

function ledgeRect(id: string, ledge: LedgeLike): Story25FloorRectXZ {
  return {
    id,
    minX: Number((ledge.x - ledge.width * 0.5).toFixed(4)),
    maxX: Number((ledge.x + ledge.width * 0.5).toFixed(4)),
    minZ: Number((ledge.z - ledge.depth * 0.5).toFixed(4)),
    maxZ: Number((ledge.z + ledge.depth * 0.5).toFixed(4))
  };
}

export const STORY25_LEFT_FLOOR_RECT_DEV: Story25FloorRectXZ = ledgeRect('s25_floor_left', STORY25_LEFT_LEDGE_DEV);
export const STORY25_RIGHT_FLOOR_RECT_DEV: Story25FloorRectXZ = ledgeRect('s25_floor_right', STORY25_RIGHT_LEDGE_DEV);
export const STORY25_FIXED_FLOOR_RECTS_DEV: readonly Story25FloorRectXZ[] = [
  STORY25_LEFT_FLOOR_RECT_DEV,
  STORY25_RIGHT_FLOOR_RECT_DEV
];

/**
 * Centre plank between the kitchens: the x[-0.7, 0.7] gap crossing is observed (crossing_108);
 * its width is DEV 0.9 (chef disc passes safely), centred on the cart track z = -0.35.
 * Final observation: the long centre plank and rails are fixed (only the cart rows move).
 */
export const STORY25_CENTER_PLANK_WIDTH_DEV = 0.9;
export const STORY25_CENTER_PLANK_RECT_DEV: Story25FloorRectXZ = {
  id: 's25_center_plank',
  minX: STORY25_LEFT_FLOOR_RECT_DEV.maxX,
  maxX: STORY25_RIGHT_FLOOR_RECT_DEV.minX,
  minZ: Number((STORY25_CART_TRACK_Z_DEV - STORY25_CENTER_PLANK_WIDTH_DEV / 2).toFixed(4)),
  maxZ: Number((STORY25_CART_TRACK_Z_DEV + STORY25_CENTER_PLANK_WIDTH_DEV / 2).toFixed(4))
};

/** Same chef footprint as Story 2-4 (DEV). */
export const STORY25_WALK_FOOTPRINT_RADIUS_DEV = 0.16;

const EPS = 1e-9;
const RIM_SAMPLES = 12;

function inRect(x: number, z: number, r: Story25FloorRectXZ): boolean {
  return x >= r.minX - EPS && x <= r.maxX + EPS && z >= r.minZ - EPS && z <= r.maxZ + EPS;
}

/** True when the point lies on a ledge or on one of the given passage pieces. */
export function isStory25PointOnFloor(
  x: number,
  z: number,
  passages: readonly Story25FloorRectXZ[] = []
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return (
    STORY25_FIXED_FLOOR_RECTS_DEV.some((r) => inRect(x, z, r)) || passages.some((r) => inRect(x, z, r))
  );
}

/** `'left' | 'right'` ledge, the passage piece id, or `null` over the void. */
export function sampleStory25FloorRegion(
  x: number,
  z: number,
  passages: readonly Story25FloorRectXZ[] = []
): 'left' | 'right' | string | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (inRect(x, z, STORY25_LEFT_FLOOR_RECT_DEV)) return 'left';
  if (inRect(x, z, STORY25_RIGHT_FLOOR_RECT_DEV)) return 'right';
  return passages.find((r) => inRect(x, z, r))?.id ?? null;
}

/** Actor disc (center + rim samples) entirely on the ledge/passage union. */
export function isStory25PositionWalkable(
  x: number,
  z: number,
  passages: readonly Story25FloorRectXZ[] = [],
  radius = STORY25_WALK_FOOTPRINT_RADIUS_DEV
): boolean {
  if (!isStory25PointOnFloor(x, z, passages)) return false;
  if (!Number.isFinite(radius) || radius <= 0) return true;
  const r = Math.max(0, radius - EPS);
  for (let k = 0; k < RIM_SAMPLES; k += 1) {
    const a = (k / RIM_SAMPLES) * Math.PI * 2;
    if (!isStory25PointOnFloor(x + Math.cos(a) * r, z + Math.sin(a) * r, passages)) return false;
  }
  return true;
}

/** `chef_1..chef_n` → spawn index 0..n-1 (the course data owns the actual poses). */
export function story25SpawnIndexOf(actorId: string): number {
  const match = /(\d+)$/.exec(actorId);
  return match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
}

export function resolveStory25SpawnPose(
  actorId: string,
  spawnForIndex: (index: number) => IslandPlanarPose
): IslandPlanarPose {
  return spawnForIndex(story25SpawnIndexOf(actorId));
}
