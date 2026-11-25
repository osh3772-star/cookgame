/**
 * Story 6-5 — Burrito & Cake Arcane Corridor layout constants (DEV candidate).
 */
export const STORY65_COURSE_ID = 'course_story_6_5_burrito_cake_gauntlet';
export const STORY65_LEVEL_ID = 'story-6-5';
export const STORY65_COURSE_TITLE_KO = '스토리 6-5 · 부리토 & 케이크 마법 회랑';

export const STORY65_GRID_STEP_DEV = 0.7;
export const STORY65_STATION_HALF_GRID_DEV = STORY65_GRID_STEP_DEV / 2;
export const STORY65_FLOOR_TOP_Y_DEV = 0;
export const STORY65_ROUND_DURATION_SECONDS_DEV = 240;

export const STORY65_RECIPE_IDS = [
  'base.burrito.beef',
  'base.burrito.chicken',
  'base.cake.honey',
  'base.cake.chocolate'
] as const;

export const STORY65_CRATE_INGREDIENTS = [
  'tortilla',
  'rice',
  'beef',
  'chicken',
  'flour',
  'egg',
  'honey',
  'chocolate'
] as const;

export const STORY65_ROOM_BOUNDS_DEV = { minX: -7.0, maxX: 7.0, minZ: -4.2, maxZ: 4.2 } as const;
export const STORY65_MOVEMENT_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -3.5, maxZ: 3.5 } as const;
export const STORY65_THROW_BOUNDS_DEV = { minX: -6.0, maxX: 6.0, minZ: -3.2, maxZ: 3.2 } as const;
export const STORY65_VIEW_BOUNDS_DEV = {
  minX: -7.2,
  maxX: 7.2,
  minY: -0.35,
  maxY: 2.35,
  minZ: -4.45,
  maxZ: 4.35
} as const;

export interface Story65RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY65_FLOOR_RECTS_DEV = {
  hall: { id: 's65_floor_hall', ...STORY65_ROOM_BOUNDS_DEV },
  northCorridor: { id: 's65_floor_north_corridor', minX: -6.3, maxX: 6.3, minZ: -3.5, maxZ: -0.35 },
  southCorridor: { id: 's65_floor_south_corridor', minX: -6.3, maxX: 6.3, minZ: 0.35, maxZ: 3.5 },
  runner: { id: 's65_floor_arcane_runner', minX: -5.6, maxX: 5.6, minZ: -1.65, maxZ: 1.65 }
} as const satisfies Readonly<Record<string, Story65RectDev>>;

export const STORY65_WALKABLE_RECTS_DEV: readonly Story65RectDev[] = [
  { id: 's65_walkable_corridor', ...STORY65_MOVEMENT_BOUNDS_DEV }
];

export const STORY65_STATION_IDS = {
  oven1: 's65_oven_1',
  oven2: 's65_oven_2',
  hobPot1: 's65_hob_pot_1',
  pan1: 's65_pan_1',
  pan2: 's65_pan_2',
  plate1: 's65_plate_1',
  plate2: 's65_plate_2',
  plate3: 's65_plate_3',
  centerCounterWest: 's65_center_counter_west',
  centerCounterEast: 's65_center_counter_east',
  serving: 's65_serving',
  plateReturn: 's65_plate_return',
  sink: 's65_sink',
  trash: 's65_trash',
  tortillaCrate: 's65_crate_tortilla',
  riceCrate: 's65_crate_rice',
  beefCrate: 's65_crate_beef',
  chickenCrate: 's65_crate_chicken',
  flourCrate: 's65_crate_flour',
  eggCrate: 's65_crate_egg',
  honeyCrate: 's65_crate_honey',
  chocolateCrate: 's65_crate_chocolate',
  board1: 's65_board_1',
  board2: 's65_board_2',
  mixer1: 's65_mixer_1',
  mixer2: 's65_mixer_2'
} as const;

export const STORY65_PLATE_RETURN_ID = STORY65_STATION_IDS.plateReturn;

export interface Story65SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY65_SPAWN_POSES_DEV: readonly Story65SpawnPoseDev[] = [
  { spawnId: 's65_spawn_1', x: -3.5, y: STORY65_FLOOR_TOP_Y_DEV, z: -1.4, yaw: Math.PI },
  { spawnId: 's65_spawn_2', x: 3.5, y: STORY65_FLOOR_TOP_Y_DEV, z: -1.4, yaw: Math.PI },
  { spawnId: 's65_spawn_3', x: -3.5, y: STORY65_FLOOR_TOP_Y_DEV, z: 1.4, yaw: 0 },
  { spawnId: 's65_spawn_4', x: 3.5, y: STORY65_FLOOR_TOP_Y_DEV, z: 1.4, yaw: 0 }
];

export function getStory65SpawnPose(index: number): Story65SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return STORY65_SPAWN_POSES_DEV[seat % STORY65_SPAWN_POSES_DEV.length];
}

export const STORY65_SOURCE_METADATA = {
  layout: 'development_grand_corridor_layout',
  dimensionsAndTiming: 'development_values'
} as const;
