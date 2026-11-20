/** Story 2-7 cellar kitchen (underground storage kitchen): shared layout contract (_DEV proportions; NOT retail measurements).
 *  Shared across course data (Story27KitchenCourse.ts), movement bounds, and blind pit/vent collision.
 *  No procedural generation: authored static fixtures only, per 02_지하저장고_레퍼런스.png.
 */

import type { IslandPlanarPose } from './IslandRiderTransport';
export const STORY27_COURSE_ID = 'course_story_2_7_cellar';
export const STORY27_RECIPE_IDS = ['base.salad.lettuce', 'base.salad.tomato'] as const;
export const STORY27_GRID_STEP_DEV = 0.7;
export const STORY27_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY27_SINK_POS_DEV = { x: -3.5, z: -0.7 } as const;
export const STORY27_PLATE_RETURN_XZ_DEV = { x: -3.5, z: 1.4 } as const;
export const STORY27_SERVING_XZ_DEV = { x: 3.5, z: 0 } as const;
export const STORY27_EXTINGUISHER_XZ_DEV = { x: -3.5, z: -2.1 } as const;
export const STORY27_CRATES_XZ_DEV = [
  { x: -2.1, z: -1.4, ingredient: 'lettuce' },
  { x: -1.4, z: -1.4, ingredient: 'tomato' },
  { x: -0.7, z: -1.4 },
  { x: 0, z: -1.4 },
  { x: 0.7, z: -1.4 },
  { x: 1.4, z: -1.4 },
  { x: 2.1, z: -1.4 }
] as const;
export const STORY27_MOVEMENT_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -2.8,
  maxZ: 2.8
} as const;
export const STORY27_VIEW_BOUNDS_DEV = {
  minX: -6.8,
  maxX: 6.8,
  minY: -1.6,
  maxY: 2.8,
  minZ: -3.5,
  maxZ: 3.5
} as const;
export const STORY27_PLATE_RETURN_ID = 's27_plate_return';
export const STORY27_EXTINGUISHER_STAND_ID = 's27_extinguisher_stand';
export type Story27Zone = 'left' | 'right' | 'center';


/**
 * Cellar layout: dark vault with low-level counters, cold-serve sink on west wall,
 * serving hatch on east wall, and a central staircase down from main floor.
 */

export const STORY27_CELLAR_FLOOR_DEV = {
  x: 0,
  y: 0,
  z: 0,
  width: 7.7,
  depth: 4.2
} as const;

export const STORY27_CELLAR_CEILING_DEV = {
  y: -3.5,
  width: 0,
  depth: 0
} as const;

export const STORY27_STAIRS_DEV = {
  x: -2.8,
  y: 0,
  z: -2.1,
  width: 1.4,
  depth: 1.4,
  minX: -3.5,
  maxX: -2.1,
  minZ: -2.8,
  maxZ: -2.1,
  lowerY: 0,
  upperY: 0.7,
  slopePerUnitZ: -0.5
} as const;

export const STORY27_SPAWN_POSES_DEV: readonly IslandPlanarPose[] = [
  { x: -3.5, z: 0.35, yaw: 0 },
  { x: 3.5, z: 0.35, yaw: Math.PI },
  { x: -3.5, z: -0.35, yaw: 0 }
];
