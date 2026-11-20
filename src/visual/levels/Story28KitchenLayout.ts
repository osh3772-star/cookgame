/** Story 2-8 orbit pizza kitchen (circular rotating platforms kitchen): shared layout contract (_DEV proportions;
 *  NOT retail measurements). Shared across course data (Story28KitchenCourse.ts), rotation controller,
 *  and disc-edge collision. No procedural generation: authored static fixtures only, per 03_공전피자_레퍼런스.png.
 */


import type { IslandPlanarPose } from './IslandRiderTransport';
export const STORY28_COURSE_ID = 'course_story_2_8_orbit_pizza';
export const STORY28_RECIPE_IDS = ['base.pizza.cheese'] as const;
export const STORY28_GRID_STEP_DEV = 0.7;
export const STORY28_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY28_DISK_RADIUS_DEV = 1.75;
export const STORY28_DISK_PIVOT_DEV = { x: 0, z: 0 } as const;
export const STORY28_PLATE_RETURN_XZ_DEV = { x: 2.1, z: -2.1 } as const;
export const STORY28_SERVING_XZ_DEV = { x: 2.8, z: 0 } as const;
export const STORY28_EXTINGUISHER_XZ_DEV = { x: -2.8, z: 0 } as const;
export const STORY28_CRATES_XZ_DEV = [
  // Inner orbit (radius 1.4): 5 cells, evenly spaced (every ~72°)
  { x: 0, z: -1.4, ingredient: 'dough' },
  { x: -1.22, z: -0.7, ingredient: 'tomato' },
  { x: -0.7, z: 1.22, ingredient: 'cheese' },
  { x: 1.22, z: 0.7, ingredient: 'dough' },
  { x: 0.7, z: -1.22 }
] as const;
export const STORY28_MOVEMENT_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -4.2,
  maxZ: 4.2
} as const;
export const STORY28_VIEW_BOUNDS_DEV = {
  minX: -6.8,
  maxX: 6.8,
  minY: -1.6,
  maxY: 2.8,
  minZ: -4.9,
  maxZ: 4.9
} as const;
export const STORY28_PLATE_RETURN_ID = 's28_plate_return';
export const STORY28_EXTINGUISHER_STAND_ID = 's28_extinguisher_stand';
export type Story28Zone = 'inner' | 'outer' | 'gate';

/** Outer track ring: full 8-tile perimeter (r = 2.1) for the ovens and serving counter. */
export const STORY28_OUTER_RING_DEV = {
  radius: 2.1,
  width: 5.6,
  depth: 0.7
} as const;

/** Central disc walkable area (radius 0.7 ~ one tile from pivot). */
export const STORY28_CENTRAL_DISK_DEV = {
  x: 0,
  y: 0,
  z: 0,
  radius: 0.7,
  depth: 1.4
} as const;

export const STORY28_SPAWN_POSES_DEV: readonly IslandPlanarPose[] = [
  { x: -2.1, z: 0, yaw: 0 },
  { x: 2.1, z: 0, yaw: Math.PI },
  { x: 0, z: -2.1, yaw: 0 }
];
