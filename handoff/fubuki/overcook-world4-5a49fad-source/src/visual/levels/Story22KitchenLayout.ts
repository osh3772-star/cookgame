/** Story 2-2: observed three-basket topology; all metric dimensions/motion below are DEV. */
export const STORY22_COURSE_ID = 'course_story_2_2_sky_pasta';
export const STORY22_RECIPE_IDS = ['base.pasta.beef', 'base.pasta.seafood'] as const;
export const STORY22_GRID_STEP_DEV = 0.7;
export const STORY22_STATION_MODEL_TARGET_XZ_DEV = 0.7;
export const STORY22_SERVE_DECK_DEV = { x: -4.2, z: 0.7, width: 2.8, depth: 2.8 } as const;
export const STORY22_PREP_DECK_DEV = { x: -1.4, z: 0.7, width: 2.8, depth: 2.8 } as const;
export const STORY22_PREP_Z_MOTION_DEV = { from: 0.7, to: -0.7, travelSeconds: 6, holdSeconds: 2.5, initialElapsedSeconds: 0 } as const;
export const STORY22_COOK_DECK_DEV = { x: 2.45, z: -0.35, width: 4.9, depth: 4.9 } as const;
export const STORY22_MOVEMENT_BOUNDS_DEV = { minX: -5.6, maxX: 4.9, minZ: -3.6, maxZ: 2.5 } as const;
export const STORY22_VIEW_BOUNDS_DEV = { minX: -6.6, maxX: 6.1, minY: -0.5, maxY: 2.2, minZ: -4.3, maxZ: 3.3 } as const;
export const STORY22_PLATE_RETURN_ID = 's22_plate_return';
export const STORY22_EXTINGUISHER_STAND_ID = 's22_extinguisher_stand';
export type Story22DeckZone = 'serve' | 'prep' | 'cook';
export interface Story22DeckPose { x: number; z: number; }
export interface Story22DeckPoses { serve: Story22DeckPose; prep: Story22DeckPose; cook: Story22DeckPose; }
