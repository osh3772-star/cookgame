/**
 * Original bakery floor plan for campaign slot 6-2. Coordinates and timing are development values.
 * The Wave 11 ingredient handoff informs the station roles. The western bake zone and eastern griddle zone share both ends of a short pass-through island.
 */
export const STORY62_COURSE_ID = 'course_story_6_2_cake_pancake';
export const STORY62_LEVEL_ID = 'story-6-2';
export const STORY62_COURSE_TITLE_KO = '스토리 6-2 · 케이크 & 팬케이크 주방';
export const STORY62_GRID_STEP_DEV = 0.7;
export const STORY62_STATION_HALF_GRID_DEV = STORY62_GRID_STEP_DEV / 2;
export const STORY62_FLOOR_TOP_Y_DEV = 0;
export const STORY62_ROUND_DURATION_SECONDS_DEV = 240;

export const STORY62_RECIPE_IDS = [
  'base.cake.honey',
  'base.cake.chocolate',
  'base.pancake.plain',
  'base.pancake.chocolate'
] as const;
export const STORY62_CRATE_INGREDIENTS = ['flour', 'egg', 'honey', 'chocolate'] as const;

export const STORY62_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const STORY62_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const STORY62_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const STORY62_VIEW_BOUNDS_DEV = {
  minX: -7.15, maxX: 7.15, minY: -0.3, maxY: 2.2, minZ: -5.15, maxZ: 5.15
} as const;

export interface Story62RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY62_FLOOR_RECTS_DEV = {
  hall: { id: 's62_floor_hall', ...STORY62_ROOM_BOUNDS_DEV },
  bakeZone: { id: 's62_floor_bake_zone', minX: -6.3, maxX: -0.9, minZ: -4.2, maxZ: 4.2 },
  passage: { id: 's62_floor_passage', minX: -0.9, maxX: 0.9, minZ: -4.2, maxZ: 4.2 },
  griddleZone: { id: 's62_floor_griddle_zone', minX: 0.9, maxX: 6.3, minZ: -4.2, maxZ: 4.2 }
} as const satisfies Readonly<Record<string, Story62RectDev>>;

export const STORY62_WALKABLE_RECTS_DEV: readonly Story62RectDev[] = [STORY62_FLOOR_RECTS_DEV.hall];

export const STORY62_STATION_IDS = {
  flourCrate: 's62_crate_flour',
  eggCrate: 's62_crate_egg',
  honeyCrate: 's62_crate_honey',
  chocolateCrate: 's62_crate_chocolate',
  board1: 's62_board_1',
  board2: 's62_board_2',
  mixer1: 's62_mixer_1',
  mixer2: 's62_mixer_2',
  oven1: 's62_oven_1',
  oven2: 's62_oven_2',
  pan1: 's62_pan_1',
  pan2: 's62_pan_2',
  passNorth: 's62_pass_north',
  passSouth: 's62_pass_south',
  plate1: 's62_plate_1',
  plate2: 's62_plate_2',
  plate3: 's62_plate_3',
  sink: 's62_sink',
  serving: 's62_serving',
  plateReturn: 's62_plate_return',
  trash: 's62_trash'
} as const;
export const STORY62_PLATE_RETURN_ID = STORY62_STATION_IDS.plateReturn;

export interface Story62SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY62_SPAWN_POSES_DEV: readonly Story62SpawnPoseDev[] = [
  { spawnId: 's62_spawn_1', x: -2, y: STORY62_FLOOR_TOP_Y_DEV, z: 1.35, yaw: 0 },
  { spawnId: 's62_spawn_2', x: 2, y: STORY62_FLOOR_TOP_Y_DEV, z: 1.35, yaw: 0 },
  { spawnId: 's62_spawn_3', x: -2, y: STORY62_FLOOR_TOP_Y_DEV, z: -1.35, yaw: Math.PI },
  { spawnId: 's62_spawn_4', x: 2, y: STORY62_FLOOR_TOP_Y_DEV, z: -1.35, yaw: Math.PI }
];

/** Zero-based chef index in seat order. */
export function getStory62SpawnPose(index: number): Story62SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return STORY62_SPAWN_POSES_DEV[seat % STORY62_SPAWN_POSES_DEV.length];
}

export const STORY62_SOURCE_METADATA = {
  layout: 'original_development_layout',
  recipeEvidence: 'Fubuki Wave 11 ingredient handoff',
  dimensionsAndTiming: 'development_values'
} as const;
