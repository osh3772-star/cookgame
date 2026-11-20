/** Story 2-6 rotating mine kitchen; measured retail dimensions and motion are not established. */
export const STORY26_COURSE_ID = 'course_story_2_6_mine_burger';
export const STORY26_RECIPE_IDS = ['base.burger.basic', 'base.burger.cheese'] as const;
export const STORY26_GRID_STEP_DEV = 0.7;
export const STORY26_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY26_TURNTABLE_RADIUS_DEV = 2.45;
export const STORY26_TURNTABLE_PIVOT_DEV = { x: 0, z: 0 } as const;

/** Draft rectangles only; final floor union and any gap behavior belong to central integration. */
export const STORY26_MAIN_FLOOR_DEV = { x: 0, z: 0, width: 11.2, depth: 5.6 } as const;
export const STORY26_SERVICE_LEDGE_DEV = { x: 4.2, z: 2.8, width: 2.8, depth: 0.7 } as const;
export const STORY26_MOVEMENT_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -3.15,
  maxZ: 3.15
} as const;
export const STORY26_VIEW_BOUNDS_DEV = {
  minX: -6.8,
  maxX: 6.8,
  minY: -1.6,
  maxY: 2.8,
  minZ: -4.3,
  maxZ: 4.3
} as const;
/**
 * Rails leave the turntable southwards into the chasm (READY frame): this strip south of the disc
 * is not walkable floor (DEV). Without it a 0.35 gap would let chefs slip past the vertical bar.
 */
export const STORY26_SOUTH_TRACK_NOTCH_DEV = { minX: -0.7, maxX: 0.7, minZ: 2.45, maxZ: 2.8 } as const;
export const STORY26_PLATE_RETURN_ID = 's26_plate_return';
export const STORY26_EXTINGUISHER_STAND_ID = 's26_extinguisher_stand';
