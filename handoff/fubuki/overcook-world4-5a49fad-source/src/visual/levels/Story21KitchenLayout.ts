/** Story 2-1 river kitchen: observed topology, authored DEV dimensions and motion. */
export const STORY21_COURSE_ID = 'course_story_2_1_river_fry';
export const STORY21_RECIPE_IDS = ['base.fried.potato', 'base.fried.chicken', 'base.fried.combo'] as const;
export const STORY21_GRID_STEP_DEV = 0.7;
export const STORY21_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY21_PREP_RAFT_DEV = { width: 5.6, depth: 2.1 } as const;
export const STORY21_COOK_RAFT_DEV = { width: 6.3, depth: 2.8, x: 0, z: 1.75 } as const;
export const STORY21_PREP_X_MOTION_DEV = { from: -1.5, to: 1.5, travelSeconds: 7, holdSeconds: 1, initialElapsedSeconds: 0 } as const;
export const STORY21_PREP_Z_MOTION_DEV = { from: -2.75, to: -2.05, travelSeconds: 3.5, holdSeconds: 0.5, initialElapsedSeconds: 0 } as const;
export const STORY21_MOVEMENT_BOUNDS_DEV = { minX: -4.5, maxX: 4.5, minZ: -4.1, maxZ: 3.45 } as const;
export const STORY21_VIEW_BOUNDS_DEV = { minX: -5.5, maxX: 5.5, minY: -0.4, maxY: 1.65, minZ: -4.75, maxZ: 4.0 } as const;
export const STORY21_THROW_ROOM_CLAMP_XZ_DEV = STORY21_MOVEMENT_BOUNDS_DEV;
export const STORY21_PLATE_RETURN_ID = 's21_plate_return';
export const STORY21_EXTINGUISHER_STAND_ID = 's21_extinguisher_stand';
export const STORY21_EXTINGUISHER_STAND_LOCAL_XZ_DEV: readonly [number, number] = [-2.8, -1.05];
export const STORY21_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [-2.8, 0.7];
export type Story21RaftZone = 'prep' | 'cook';
