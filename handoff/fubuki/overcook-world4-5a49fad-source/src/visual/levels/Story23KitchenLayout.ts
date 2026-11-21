/** Story 2-3 observed separated kitchens and moving service basket; authored DEV metres/timings. */
export const STORY23_COURSE_ID = 'course_story_2_3_shuttle_pasta';
export const STORY23_RECIPE_IDS = ['base.pasta.mushroom', 'base.pasta.beef'] as const;
export const STORY23_GRID_STEP_DEV = 0.7;
export const STORY23_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY23_LEFT_KITCHEN_DEV = { x: -3.5, z: -0.35, width: 4.2, depth: 4.2 } as const;
export const STORY23_RIGHT_KITCHEN_DEV = { x: 3.15, z: -0.7, width: 4.9, depth: 4.9 } as const;
export const STORY23_SERVICE_BASKET_DEV = { z: 3.5, width: 4.2, depth: 2.8 } as const;
export const STORY23_SERVICE_X_MOTION_DEV = { from: -3.5, to: 3.15, travelSeconds: 6.5, holdSeconds: 3, initialElapsedSeconds: 9.5 } as const;
export const STORY23_MOVEMENT_BOUNDS_DEV = { minX: -5.6, maxX: 5.6, minZ: -3.15, maxZ: 1.75 } as const;
export const STORY23_VIEW_BOUNDS_DEV = { minX: -6.6, maxX: 6.6, minY: -0.9, maxY: 2.1, minZ: -4.0, maxZ: 5.3 } as const;
export const STORY23_PLATE_RETURN_ID = 's23_plate_return';
export const STORY23_EXTINGUISHER_STAND_ID = 's23_extinguisher_stand';
export type Story23StationZone = 'left' | 'right' | 'shuttle';
