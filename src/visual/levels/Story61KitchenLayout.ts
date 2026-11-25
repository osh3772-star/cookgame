/**
 * Original bakery floor plan for campaign slot 6-1. Coordinates and timing are development values.
 * The Wave 11 ingredient handoff informs the station roles. The prep run faces an open central hall, with ovens on the north wall and a separate east wash lane.
 */
export const STORY61_COURSE_ID = 'course_story_6_1_cake_bakery';
export const STORY61_LEVEL_ID = 'story-6-1';
export const STORY61_COURSE_TITLE_KO = '스토리 6-1 · 케이크 베이커리';
export const STORY61_GRID_STEP_DEV = 0.7;
export const STORY61_STATION_HALF_GRID_DEV = STORY61_GRID_STEP_DEV / 2;
export const STORY61_FLOOR_TOP_Y_DEV = 0;
export const STORY61_ROUND_DURATION_SECONDS_DEV = 240;

export const STORY61_RECIPE_IDS = [
  'base.cake.honey',
  'base.cake.chocolate',
  'base.cake.carrot'
] as const;
export const STORY61_CRATE_INGREDIENTS = ['flour', 'egg', 'honey', 'chocolate', 'carrot'] as const;

export const STORY61_ROOM_BOUNDS_DEV = { minX: -5.6, maxX: 5.6, minZ: -3.85, maxZ: 3.85 } as const;
export const STORY61_MOVEMENT_BOUNDS_DEV = { minX: -5.3, maxX: 5.3, minZ: -3.55, maxZ: 3.55 } as const;
export const STORY61_THROW_BOUNDS_DEV = { minX: -5, maxX: 5, minZ: -3.25, maxZ: 3.25 } as const;
export const STORY61_VIEW_BOUNDS_DEV = {
  minX: -5.8, maxX: 5.8, minY: -0.3, maxY: 2.2, minZ: -4.15, maxZ: 4.05
} as const;

export interface Story61RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY61_FLOOR_RECTS_DEV = {
  hall: { id: 's61_floor_hall', ...STORY61_ROOM_BOUNDS_DEV },
  ovenRun: { id: 's61_floor_oven_run', minX: -5.6, maxX: 5.6, minZ: -3.85, maxZ: -1.25 },
  aisle: { id: 's61_floor_aisle', minX: -5.6, maxX: 5.6, minZ: -1.25, maxZ: 1.25 },
  prepRun: { id: 's61_floor_prep_run', minX: -5.6, maxX: 5.6, minZ: 1.25, maxZ: 3.85 }
} as const satisfies Readonly<Record<string, Story61RectDev>>;

export const STORY61_WALKABLE_RECTS_DEV: readonly Story61RectDev[] = [STORY61_FLOOR_RECTS_DEV.hall];

export const STORY61_STATION_IDS = {
  flourCrate: 's61_crate_flour',
  eggCrate: 's61_crate_egg',
  honeyCrate: 's61_crate_honey',
  chocolateCrate: 's61_crate_chocolate',
  carrotCrate: 's61_crate_carrot',
  board1: 's61_board_1',
  board2: 's61_board_2',
  mixer1: 's61_mixer_1',
  mixer2: 's61_mixer_2',
  oven1: 's61_oven_1',
  oven2: 's61_oven_2',
  plate1: 's61_plate_1',
  plate2: 's61_plate_2',
  plate3: 's61_plate_3',
  sink: 's61_sink',
  serving: 's61_serving',
  plateReturn: 's61_plate_return',
  trash: 's61_trash'
} as const;
export const STORY61_PLATE_RETURN_ID = STORY61_STATION_IDS.plateReturn;

export interface Story61SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY61_SPAWN_POSES_DEV: readonly Story61SpawnPoseDev[] = [
  { spawnId: 's61_spawn_1', x: -2.1, y: STORY61_FLOOR_TOP_Y_DEV, z: 1.25, yaw: 0 },
  { spawnId: 's61_spawn_2', x: 1.4, y: STORY61_FLOOR_TOP_Y_DEV, z: 1.25, yaw: 0 },
  { spawnId: 's61_spawn_3', x: -2.1, y: STORY61_FLOOR_TOP_Y_DEV, z: -1.25, yaw: Math.PI },
  { spawnId: 's61_spawn_4', x: 1.4, y: STORY61_FLOOR_TOP_Y_DEV, z: -1.25, yaw: Math.PI }
];

/** Zero-based chef index in seat order. */
export function getStory61SpawnPose(index: number): Story61SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return STORY61_SPAWN_POSES_DEV[seat % STORY61_SPAWN_POSES_DEV.length];
}

export const STORY61_SOURCE_METADATA = {
  layout: 'original_development_layout',
  recipeEvidence: 'Fubuki Wave 11 ingredient handoff',
  dimensionsAndTiming: 'development_values'
} as const;
