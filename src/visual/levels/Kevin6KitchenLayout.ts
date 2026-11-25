/**
 * Original floor plan for the Kevin 6 bonus slot. Coordinates and timing are development values.
 * An open mixing island links the west bakery with the east steamer bank.
 */
export const KEVIN6_COURSE_ID = 'course_kevin_6_cake_steam';
export const KEVIN6_LEVEL_ID = 'kevin-6';
export const KEVIN6_COURSE_TITLE_KO = 'Kevin 6 · 케이크 & 딤섬 보너스 주방';
export const KEVIN6_GRID_STEP_DEV = 0.7;
export const KEVIN6_STATION_HALF_GRID_DEV = KEVIN6_GRID_STEP_DEV / 2;
export const KEVIN6_FLOOR_TOP_Y_DEV = 0;
export const KEVIN6_ROUND_DURATION_SECONDS_DEV = 240;

export const KEVIN6_RECIPE_IDS = [
  'base.cake.honey',
  'base.cake.carrot',
  'base.dumpling.beef',
  'base.dumpling.shrimp'
] as const;
export const KEVIN6_CRATE_INGREDIENTS = [
  'flour', 'egg', 'honey', 'carrot', 'beef', 'shrimp'
] as const;

export const KEVIN6_ROOM_BOUNDS_DEV = { minX: -5.95, maxX: 5.95, minZ: -4.55, maxZ: 4.55 } as const;
export const KEVIN6_MOVEMENT_BOUNDS_DEV = { minX: -5.65, maxX: 5.65, minZ: -4.25, maxZ: 4.25 } as const;
export const KEVIN6_THROW_BOUNDS_DEV = { minX: -5.35, maxX: 5.35, minZ: -3.95, maxZ: 3.95 } as const;
export const KEVIN6_VIEW_BOUNDS_DEV = {
  minX: -6.15, maxX: 6.15, minY: -0.3, maxY: 2.2, minZ: -4.75, maxZ: 4.7
} as const;

export interface Kevin6RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const KEVIN6_FLOOR_RECTS_DEV = {
  hall: { id: 'k6_floor_hall', ...KEVIN6_ROOM_BOUNDS_DEV },
  bakeRun: { id: 'k6_floor_bake_run', minX: -5.95, maxX: -1.15, minZ: -4.55, maxZ: 4.55 },
  mixAisle: { id: 'k6_floor_mix_aisle', minX: -1.15, maxX: 1.15, minZ: -4.55, maxZ: 4.55 },
  steamRun: { id: 'k6_floor_steam_run', minX: 1.15, maxX: 5.95, minZ: -4.55, maxZ: 4.55 }
} as const satisfies Readonly<Record<string, Kevin6RectDev>>;

export const KEVIN6_WALKABLE_RECTS_DEV: readonly Kevin6RectDev[] = [KEVIN6_FLOOR_RECTS_DEV.hall];

export const KEVIN6_STATION_IDS = {
  oven1: 'k6_oven_1',
  oven2: 'k6_oven_2',
  plate1: 'k6_plate_1',
  plate2: 'k6_plate_2',
  steamer1: 'k6_steamer_1',
  steamer2: 'k6_steamer_2',
  mixer1: 'k6_mixer_1',
  board1: 'k6_board_1',
  board2: 'k6_board_2',
  mixer2: 'k6_mixer_2',
  flourCrate: 'k6_crate_flour',
  eggCrate: 'k6_crate_egg',
  honeyCrate: 'k6_crate_honey',
  carrotCrate: 'k6_crate_carrot',
  beefCrate: 'k6_crate_beef',
  shrimpCrate: 'k6_crate_shrimp',
  serving: 'k6_serving',
  plate3: 'k6_plate_3',
  plateReturn: 'k6_plate_return',
  sink: 'k6_sink',
  trash: 'k6_trash'
} as const;
export const KEVIN6_PLATE_RETURN_ID = KEVIN6_STATION_IDS.plateReturn;

export interface Kevin6SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const KEVIN6_SPAWN_POSES_DEV: readonly Kevin6SpawnPoseDev[] = [
  { spawnId: 'k6_spawn_1', x: -2.8, y: KEVIN6_FLOOR_TOP_Y_DEV, z: 1.55, yaw: Math.PI },
  { spawnId: 'k6_spawn_2', x: 2.8, y: KEVIN6_FLOOR_TOP_Y_DEV, z: 1.55, yaw: Math.PI },
  { spawnId: 'k6_spawn_3', x: -2.8, y: KEVIN6_FLOOR_TOP_Y_DEV, z: -1.55, yaw: 0 },
  { spawnId: 'k6_spawn_4', x: 2.8, y: KEVIN6_FLOOR_TOP_Y_DEV, z: -1.55, yaw: 0 }
];

/** Zero-based chef index in seat order. */
export function getKevin6SpawnPose(index: number): Kevin6SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return KEVIN6_SPAWN_POSES_DEV[seat % KEVIN6_SPAWN_POSES_DEV.length];
}

export const KEVIN6_SOURCE_METADATA = {
  layout: 'original_development_layout',
  recipeEvidence: 'shared_base_recipe_catalog',
  dimensionsAndTiming: 'development_values'
} as const;
