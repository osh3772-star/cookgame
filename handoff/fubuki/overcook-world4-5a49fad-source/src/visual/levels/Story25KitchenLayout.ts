/** Story 2-5 mine burrito kitchen: observed initial fixed kitchen ledges; authored DEV metres/bounds pending dynamic center walkway observation. */
export const STORY25_COURSE_ID = 'course_story_2_5_mine_burrito';
export const STORY25_RECIPE_IDS = ['base.burrito.beef', 'base.burrito.chicken'] as const;
export const STORY25_GRID_STEP_DEV = 0.7;
export const STORY25_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY25_LEFT_LEDGE_DEV = { x: -3.15, z: 0, width: 4.9, depth: 5.6 } as const;
export const STORY25_RIGHT_LEDGE_DEV = { x: 3.15, z: 0, width: 4.9, depth: 5.6 } as const;
export const STORY25_MOVEMENT_BOUNDS_DEV = { minX: -5.6, maxX: 5.6, minZ: -2.8, maxZ: 2.8 } as const;
export const STORY25_VIEW_BOUNDS_DEV = { minX: -6.8, maxX: 6.8, minY: -1.6, maxY: 2.8, minZ: -4.1, maxZ: 4.1 } as const;
export const STORY25_PLATE_RETURN_ID = 's25_plate_return';
export const STORY25_EXTINGUISHER_STAND_ID = 's25_extinguisher_stand';
export type Story25StationZone = 'left' | 'right';
