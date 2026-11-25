/**
 * Kevin 8 — Grand Challenge Final Bonus Kitchen layout constants (DEV candidate).
 */
export const KEVIN8_COURSE_ID = 'course_kevin_8_grand_challenge';
export const KEVIN8_LEVEL_ID = 'kevin-8';
export const KEVIN8_COURSE_TITLE_KO = 'Kevin 8 · 그랜드 챌린지 주방';

export const KEVIN8_GRID_STEP_DEV = 0.7;
export const KEVIN8_STATION_HALF_GRID_DEV = KEVIN8_GRID_STEP_DEV / 2;
export const KEVIN8_FLOOR_TOP_Y_DEV = 0;
export const KEVIN8_ROUND_DURATION_SECONDS_DEV = 300;

export const KEVIN8_RECIPE_IDS = [
  'base.sushi.mixed',
  'base.pasta.seafood',
  'base.pizza.chicken',
  'base.cake.chocolate'
] as const;

export const KEVIN8_CRATE_INGREDIENTS = [
  'rice',
  'nori',
  'fish',
  'shrimp',
  'cucumber',
  'pasta',
  'pizza_dough',
  'tomato',
  'cheese',
  'chicken',
  'flour',
  'egg',
  'honey',
  'chocolate'
] as const;

export const KEVIN8_ROOM_BOUNDS_DEV = { minX: -8.4, maxX: 8.4, minZ: -4.55, maxZ: 4.55 } as const;
export const KEVIN8_MOVEMENT_BOUNDS_DEV = { minX: -7.7, maxX: 7.7, minZ: -3.85, maxZ: 3.85 } as const;
export const KEVIN8_THROW_BOUNDS_DEV = { minX: -7.35, maxX: 7.35, minZ: -3.5, maxZ: 3.5 } as const;
export const KEVIN8_VIEW_BOUNDS_DEV = {
  minX: -8.6,
  maxX: 8.6,
  minY: -0.35,
  maxY: 2.35,
  minZ: -4.75,
  maxZ: 4.7
} as const;

export interface Kevin8RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const KEVIN8_FLOOR_RECTS_DEV = {
  hall: { id: 'kv8_floor_hall', ...KEVIN8_ROOM_BOUNDS_DEV },
  northCorridor: { id: 'kv8_floor_north_corridor', minX: -7.7, maxX: 7.7, minZ: -3.85, maxZ: -0.35 },
  southCorridor: { id: 'kv8_floor_south_corridor', minX: -7.7, maxX: 7.7, minZ: 0.35, maxZ: 3.85 },
  goldRunner: { id: 'kv8_floor_gold_runner', minX: -6.8, maxX: 6.8, minZ: -1.85, maxZ: 1.85 }
} as const satisfies Readonly<Record<string, Kevin8RectDev>>;

export const KEVIN8_WALKABLE_RECTS_DEV: readonly Kevin8RectDev[] = [
  { id: 'kv8_walkable_arena', ...KEVIN8_MOVEMENT_BOUNDS_DEV }
];

export const KEVIN8_STATION_IDS = {
  oven1: 'kv8_oven_1',
  oven2: 'kv8_oven_2',
  hobPot1: 'kv8_hob_pot_1',
  hobPot2: 'kv8_hob_pot_2',
  pan1: 'kv8_pan_1',
  pan2: 'kv8_pan_2',
  serving: 'kv8_serving',
  plateReturn: 'kv8_plate_return',
  sink: 'kv8_sink',
  trash: 'kv8_trash',
  mixer1: 'kv8_mixer_1',
  mixer2: 'kv8_mixer_2',
  board1: 'kv8_board_1',
  board2: 'kv8_board_2',
  plate1: 'kv8_plate_1',
  plate2: 'kv8_plate_2',
  plate3: 'kv8_plate_3',
  plate4: 'kv8_plate_4',
  riceCrate: 'kv8_crate_rice',
  noriCrate: 'kv8_crate_nori',
  fishCrate: 'kv8_crate_fish',
  shrimpCrate: 'kv8_crate_shrimp',
  cucumberCrate: 'kv8_crate_cucumber',
  pastaCrate: 'kv8_crate_pasta',
  pizzaDoughCrate: 'kv8_crate_pizza_dough',
  tomatoCrate: 'kv8_crate_tomato',
  cheeseCrate: 'kv8_crate_cheese',
  chickenCrate: 'kv8_crate_chicken',
  flourCrate: 'kv8_crate_flour',
  eggCrate: 'kv8_crate_egg',
  honeyCrate: 'kv8_crate_honey',
  chocolateCrate: 'kv8_crate_chocolate'
} as const;

export const KEVIN8_PLATE_RETURN_ID = KEVIN8_STATION_IDS.plateReturn;

export interface Kevin8SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const KEVIN8_SPAWN_POSES_DEV: readonly Kevin8SpawnPoseDev[] = [
  { spawnId: 'kv8_spawn_1', x: -4.2, y: KEVIN8_FLOOR_TOP_Y_DEV, z: -1.75, yaw: 0 },
  { spawnId: 'kv8_spawn_2', x: 3.5, y: KEVIN8_FLOOR_TOP_Y_DEV, z: -1.75, yaw: 0 },
  { spawnId: 'kv8_spawn_3', x: -4.2, y: KEVIN8_FLOOR_TOP_Y_DEV, z: 1.75, yaw: Math.PI },
  { spawnId: 'kv8_spawn_4', x: 3.5, y: KEVIN8_FLOOR_TOP_Y_DEV, z: 1.75, yaw: Math.PI }
];

export function getKevin8SpawnPose(indexOrActorId: number | string = 0): Kevin8SpawnPoseDev {
  const numeric =
    typeof indexOrActorId === 'number'
      ? indexOrActorId
      : Number(/(\d+)$/.exec(indexOrActorId)?.[1] ?? 1) - 1;
  const seat = Number.isFinite(numeric)
    ? ((Math.floor(numeric) % KEVIN8_SPAWN_POSES_DEV.length) + KEVIN8_SPAWN_POSES_DEV.length) %
      KEVIN8_SPAWN_POSES_DEV.length
    : 0;
  return KEVIN8_SPAWN_POSES_DEV[seat];
}

export const KEVIN8_SOURCE_METADATA = {
  layout: 'development_twin_corridor_challenge_hall',
  dimensionsAndTiming: 'development_values'
} as const;
