/** Story 2-4 mine burrito kitchen: observed topology; metric dimensions are authored DEV. */
export const STORY24_COURSE_ID = 'course_story_2_4_mine_burrito';
export const STORY24_RECIPE_IDS = ['base.burrito.beef', 'base.burrito.mushroom'] as const;
export const STORY24_GRID_STEP_DEV = 0.7;
export const STORY24_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY24_LEFT_LEDGE_DEV = { x: -2.8, z: 0, width: 3.5, depth: 6.3 } as const;
export const STORY24_RIGHT_LEDGE_DEV = { x: 2.8, z: 0, width: 3.5, depth: 6.3 } as const;
export const STORY24_BRIDGE_DEV = { x: 0, z: 2.8, width: 2.1, depth: 0.7 } as const;
export const STORY24_MOVEMENT_BOUNDS_DEV = { minX: -4.55, maxX: 4.55, minZ: -3.15, maxZ: 3.15 } as const;
export const STORY24_VIEW_BOUNDS_DEV = { minX: -5.8, maxX: 5.8, minY: -1.8, maxY: 2.8, minZ: -4.3, maxZ: 4.25 } as const;
export const STORY24_PLATE_RETURN_ID = 's24_plate_return';
export const STORY24_EXTINGUISHER_STAND_ID = 's24_extinguisher_stand';
export type Story24StationZone = 'left' | 'right';
