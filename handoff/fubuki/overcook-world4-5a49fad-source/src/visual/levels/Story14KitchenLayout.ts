/** Story 1-4 shared geometry. Coordinates and belt motion are DEV, not retail measurements. */
export const STORY14_COURSE_ID = 'course_story_1_4_sushi_conveyors';
export const STORY14_RECIPE_IDS = ['base.sushi.fish', 'base.sushi.cucumber'] as const;
export const STORY14_ROOM_BOUNDS_DEV = { halfX: 4.8, halfZ: 4.2, gridStep: 0.66, stationHalfXZ: 0.33 } as const;
export const STORY14_MOVEMENT_BOUNDS_DEV = { minX: -4.5, maxX: 4.5, minZ: -3.9, maxZ: 3.9 } as const;
export const STORY14_VIEW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minY: -0.2, maxY: 1.8, minZ: -4.65, maxZ: 4.65 } as const;
export const STORY14_RING_CENTERS_DEV: ReadonlyArray<readonly [number, number]> = [[-1.7, 0], [1.7, 0]];
export const STORY14_RING_HALF_SIZE_DEV = 1.32;
export const STORY14_RING_TILE_OFFSETS_DEV = [-0.99, -0.33, 0.33, 0.99] as const;
export const STORY14_EXTINGUISHER_STAND_ID = 's14_extinguisher_stand';
export const STORY14_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [0, -2.64];
export const STORY14_PLANTERS_DEV: ReadonlyArray<readonly [number, number]> = [[0, -3.3]];
export const STORY14_FLOOR_DRAINS_DEV: ReadonlyArray<readonly [number, number]> = [[-3.55, 1.65], [3.55, -1.65]];
export const STORY14_PLATE_RETURN_ID = 's14_plate_return';
export const STORY14_STATION_MODEL_TARGET_XZ_DEV = 0.66;
export const STORY14_THROW_ROOM_CLAMP_XZ_DEV = STORY14_MOVEMENT_BOUNDS_DEV;

export interface Story14FloorBeltDefinition {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly velocityX: number;
  readonly velocityZ: number;
}

/** The video establishes two horizontal floor strips; directions/speeds remain unmeasured. */
export const STORY14_FLOOR_BELTS_DEV: readonly Story14FloorBeltDefinition[] = [
  { id: 's14_floor_belt_north', minX: -3.02, maxX: 3.02, minZ: -1.98, maxZ: -1.32, velocityX: 0.65, velocityZ: 0 },
  { id: 's14_floor_belt_south', minX: -3.02, maxX: 3.02, minZ: 1.32, maxZ: 1.98, velocityX: -0.65, velocityZ: 0 },
];
