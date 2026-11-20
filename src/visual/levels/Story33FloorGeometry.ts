/**
 * Pure planar floor geometry, stone alcove dividers, and swept/substepped crate contact
 * helpers for Story 3-3 ("스토리 3-3 · 성 안의 회전 피자 주방").
 *
 * Consumes ONLY shared Layout rectangles (`Story33KitchenLayout.ts`), Course colliders
 * (`Story33KitchenCourse.ts`), and `Story33OrbitSnapshot` (`Story33IngredientOrbit.ts`).
 */
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  story33OrbitCollisionBoxes,
  type Story33IngredientOrbit,
  type Story33OrbitSnapshot
} from './Story33IngredientOrbit';
import {
  STORY33_FIXED_COLLISION_BOXES,
  STORY33_MOVING_COLLISION_BOXES_DEV
} from './Story33KitchenCourse';
import {
  STORY33_FLOOR_RECTS_DEV,
  STORY33_MAIN_FLOOR_DEV,
  type Story33FloorRectDev
} from './Story33KitchenLayout';
import {
  STORY33_FLOOR_SEAM_AABB,
  STORY33_FLOOR_SEAM_GLB_URL,
  STORY33_FLOOR_SEAM_ROOT_NAME,
  STORY33_FLOOR_SEAM_TILE_OFFSETS,
  Story33FloorSeamTileManager
} from './Story33FloorSeamAssetLoader';

export {
  STORY33_FLOOR_SEAM_AABB,
  STORY33_FLOOR_SEAM_GLB_URL,
  STORY33_FLOOR_SEAM_ROOT_NAME,
  STORY33_FLOOR_SEAM_TILE_OFFSETS,
  Story33FloorSeamTileManager
};

/** Returns the precomputed 2x2 grid tile offsets for Story 3-3 floor seams. */
export function getStory33FloorSeamPlacements(): readonly (readonly [number, number, number])[] {
  return STORY33_FLOOR_SEAM_TILE_OFFSETS;
}

/** Instantiates a Story33FloorSeamTileManager attached to an optional Three.js parent group. */
export function createStory33FloorSeamManager(parent?: import('three').Group): Story33FloorSeamTileManager {
  return new Story33FloorSeamTileManager(parent);
}

export interface Story33PlanarPose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY33_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
export const STORY33_CHEF_COLLIDER_RADIUS_DEV = 0.3;
export const STORY33_ORBIT_SUBSTEP_MAX_DT_DEV = 0.04;

/**
 * Source-visible inner stone partition walls along the north mouth of the lower-left and
 * lower-right oven alcoves (`z = 1.4`), leaving `[ -5.2 .. -4.2 ]` and `[ +4.2 .. +5.2 ]` open
 * inward toward the main kitchen floor so chefs walk cleanly inside to reach both ovens.
 */
export const STORY33_ALCOVE_PARTITION_COLLIDERS_DEV: readonly StaticBoxXZ[] = [
  {
    id: 's33_alcove_divider_left',
    minX: -6.3,
    maxX: -5.2,
    minZ: 1.25,
    maxZ: 1.55
  },
  {
    id: 's33_alcove_divider_right',
    minX: 5.2,
    maxX: 6.3,
    minZ: 1.25,
    maxZ: 1.55
  }
];

export const STORY33_STATIC_OBSTACLES_DEV: readonly StaticBoxXZ[] = [
  ...STORY33_FIXED_COLLISION_BOXES,
  ...STORY33_ALCOVE_PARTITION_COLLIDERS_DEV
];

const EPS = 1e-9;
const RIM_SAMPLES = 12;

function insideRect(
  x: number,
  z: number,
  rect: { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number }
): boolean {
  return (
    x >= rect.minX - EPS &&
    x <= rect.maxX + EPS &&
    z >= rect.minZ - EPS &&
    z <= rect.maxZ + EPS
  );
}

export function story33FloorHeightAt(
  x: number,
  z: number,
  rects: readonly Story33FloorRectDev[] = STORY33_FLOOR_RECTS_DEV
): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (const rect of rects) {
    if (insideRect(x, z, rect)) return rect.y;
  }
  return null;
}

export function isStory33PointOnFloor(
  x: number,
  z: number,
  rects: readonly Story33FloorRectDev[] = STORY33_FLOOR_RECTS_DEV
): boolean {
  return story33FloorHeightAt(x, z, rects) !== null;
}

/**
 * Disc walkability across the union of `STORY33_MAIN_FLOOR_DEV` and the two lower oven alcoves.
 * Rejects non-walkable outer flanks north of the oven alcoves (`|x| > 5.25, z < 1.4`).
 */
export function isStory33PositionWalkable(
  x: number,
  z: number,
  radius = STORY33_WALK_FOOTPRINT_RADIUS_DEV,
  rects: readonly Story33FloorRectDev[] = STORY33_FLOOR_RECTS_DEV
): boolean {
  if (!isStory33PointOnFloor(x, z, rects)) return false;
  if (!Number.isFinite(radius) || radius <= 0) return true;
  const r = Math.max(0, radius - EPS);
  for (let k = 0; k < RIM_SAMPLES; k += 1) {
    const a = (k / RIM_SAMPLES) * Math.PI * 2;
    if (!isStory33PointOnFloor(x + Math.cos(a) * r, z + Math.sin(a) * r, rects)) {
      return false;
    }
  }
  return true;
}

export function clampStory33PointToFloor(
  x: number,
  z: number,
  margin = STORY33_WALK_FOOTPRINT_RADIUS_DEV,
  rects: readonly Story33FloorRectDev[] = STORY33_FLOOR_RECTS_DEV
): { readonly x: number; readonly z: number } {
  if (isStory33PositionWalkable(x, z, margin, rects)) {
    return { x, z };
  }
  let bestX = STORY33_MAIN_FLOOR_DEV.x;
  let bestZ = STORY33_MAIN_FLOOR_DEV.z;
  let bestDistSq = Infinity;
  for (const rect of rects) {
    const cx = Math.max(rect.minX + margin, Math.min(rect.maxX - margin, x));
    const cz = Math.max(rect.minZ + margin, Math.min(rect.maxZ - margin, z));
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestZ = cz;
    }
  }
  return { x: bestX, z: bestZ };
}

export function story33AllObstacles(snapshot: Story33OrbitSnapshot): StaticBoxXZ[] {
  return [
    ...STORY33_FIXED_COLLISION_BOXES,
    ...STORY33_ALCOVE_PARTITION_COLLIDERS_DEV,
    ...story33OrbitCollisionBoxes(STORY33_MOVING_COLLISION_BOXES_DEV, snapshot)
  ];
}

function pushOutFromBox(
  x: number,
  z: number,
  box: StaticBoxXZ,
  radius: number,
  sweepX = 0,
  sweepZ = 0
): { readonly x: number; readonly z: number } | null {
  const minX = box.minX - radius;
  const maxX = box.maxX + radius;
  const minZ = box.minZ - radius;
  const maxZ = box.maxZ + radius;
  if (x <= minX + EPS || x >= maxX - EPS || z <= minZ + EPS || z >= maxZ - EPS) {
    return null;
  }

  const candidates = [
    { nx: minX, nz: z, dx: minX - x, dz: 0, pen: x - minX },
    { nx: maxX, nz: z, dx: maxX - x, dz: 0, pen: maxX - x },
    { nx: x, nz: minZ, dx: 0, dz: minZ - z, pen: z - minZ },
    { nx: x, nz: maxZ, dx: 0, dz: maxZ - z, pen: maxZ - z }
  ] as const;

  const sweepLen = Math.hypot(sweepX, sweepZ);
  let best: (typeof candidates)[number] = candidates[0];
  let bestScore = Infinity;
  for (const cand of candidates) {
    // Prefer minimum penetration; for nearly tied exits during swept crate contact, favor
    // the face aligned with the crate's motion direction so chefs aren't popped behind it.
    let score = cand.pen;
    if (sweepLen > 1e-6) {
      const len = Math.max(1e-6, Math.hypot(cand.dx, cand.dz));
      const dot = (cand.dx / len) * (sweepX / sweepLen) + (cand.dz / len) * (sweepZ / sweepLen);
      score -= dot * 0.06;
    }
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return { x: best.nx, z: best.nz };
}

function pushChefOutForSnapshot(
  startX: number,
  startZ: number,
  snapshot: Story33OrbitSnapshot,
  chefRadius: number
): { readonly x: number; readonly z: number } {
  const movingBoxes = story33OrbitCollisionBoxes(STORY33_MOVING_COLLISION_BOXES_DEV, snapshot);
  let x = startX;
  let z = startZ;

  for (let pass = 0; pass < 3; pass += 1) {
    let moved = false;
    for (const box of movingBoxes) {
      const crate = snapshot.crates[box.id];
      const pushed = pushOutFromBox(
        x,
        z,
        box,
        chefRadius,
        crate?.deltaX ?? 0,
        crate?.deltaZ ?? 0
      );
      if (pushed) {
        x = pushed.x;
        z = pushed.z;
        moved = true;
      }
    }
    for (const fixedBox of STORY33_STATIC_OBSTACLES_DEV) {
      const pushed = pushOutFromBox(x, z, fixedBox, chefRadius);
      if (pushed) {
        x = pushed.x;
        z = pushed.z;
        moved = true;
      }
    }
    const clamped = clampStory33PointToFloor(x, z, STORY33_WALK_FOOTPRINT_RADIUS_DEV);
    if (clamped.x !== x || clamped.z !== z) {
      x = clamped.x;
      z = clamped.z;
      moved = true;
    }
    if (!moved) break;
  }

  return { x, z };
}

/**
 * Advances `orbit` across `dtSec` in bounded substeps (`<= STORY33_ORBIT_SUBSTEP_MAX_DT_DEV`)
 * and resolves swept contact against each active chef position without trapping actors inside
 * fixed stations or off the valid floor.
 */
export function resolveStory33CratePushStep<
  TPose extends { readonly x: number; readonly z: number }
>(
  orbit: Story33IngredientOrbit,
  dtSec: number,
  actorPoses: Readonly<Record<string, TPose>>,
  chefRadius = STORY33_CHEF_COLLIDER_RADIUS_DEV
): {
  readonly snapshot: Story33OrbitSnapshot;
  readonly resolvedPoses: Record<string, { readonly x: number; readonly z: number }>;
} {
  const actors = Object.entries(actorPoses);
  const current: Record<string, { x: number; z: number }> = {};
  for (const [id, pose] of actors) {
    current[id] = { x: pose.x, z: pose.z };
  }

  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    const snap = orbit.getSnapshot();
    for (const [id] of actors) {
      const resolved = pushChefOutForSnapshot(current[id].x, current[id].z, snap, chefRadius);
      current[id] = { x: resolved.x, z: resolved.z };
    }
    return { snapshot: snap, resolvedPoses: current };
  }

  const substeps = Math.max(1, Math.ceil(dtSec / STORY33_ORBIT_SUBSTEP_MAX_DT_DEV));
  const stepDt = dtSec / substeps;
  let snapshot = orbit.getSnapshot();

  for (let s = 0; s < substeps; s += 1) {
    snapshot = orbit.update(stepDt);
    for (const [id] of actors) {
      const resolved = pushChefOutForSnapshot(current[id].x, current[id].z, snapshot, chefRadius);
      current[id] = { x: resolved.x, z: resolved.z };
    }
  }

  return { snapshot, resolvedPoses: current };
}
