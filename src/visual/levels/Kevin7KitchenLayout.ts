/**
 * Original floor plan for the Kevin 7 bonus slot. Coordinates and timing are development values.
 * A short central prep island keeps the salad run, griddles, and fryers connected.
 */
export const KEVIN7_COURSE_ID = 'course_kevin_7_burger_salad';
export const KEVIN7_LEVEL_ID = 'kevin-7';
export const KEVIN7_COURSE_TITLE_KO = 'Kevin 7 · 샐러드 & 치즈버거 급행 주방';
export const KEVIN7_GRID_STEP_DEV = 0.7;
export const KEVIN7_STATION_HALF_GRID_DEV = KEVIN7_GRID_STEP_DEV / 2;
export const KEVIN7_FLOOR_TOP_Y_DEV = 0;
export const KEVIN7_ROUND_DURATION_SECONDS_DEV = 240;

export const KEVIN7_RECIPE_IDS = [
  'base.salad.cucumber',
  'base.burger.cheese_lettuce',
  'base.burger.lettuce_tomato',
  'base.fried.combo'
] as const;
export const KEVIN7_CRATE_INGREDIENTS = [
  'lettuce', 'tomato', 'cucumber', 'burger_bun', 'beef', 'cheese', 'chicken', 'potato'
] as const;

export const KEVIN7_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const KEVIN7_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const KEVIN7_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const KEVIN7_VIEW_BOUNDS_DEV = {
  minX: -7.15, maxX: 7.15, minY: -0.3, maxY: 2.2, minZ: -5.15, maxZ: 5.15
} as const;

export interface Kevin7RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const KEVIN7_FLOOR_RECTS_DEV = {
  hall: { id: 'k7_floor_hall', ...KEVIN7_ROOM_BOUNDS_DEV },
  saladRun: { id: 'k7_floor_salad_run', minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: -1.35 },
  prepAisle: { id: 'k7_floor_prep_aisle', minX: -6.3, maxX: 6.3, minZ: -1.35, maxZ: 1.35 },
  fryRun: { id: 'k7_floor_fry_run', minX: -6.3, maxX: 6.3, minZ: 1.35, maxZ: 4.2 }
} as const satisfies Readonly<Record<string, Kevin7RectDev>>;

export const KEVIN7_WALKABLE_RECTS_DEV: readonly Kevin7RectDev[] = [KEVIN7_FLOOR_RECTS_DEV.hall];

export const KEVIN7_STATION_IDS = {
  lettuceCrate: 'k7_crate_lettuce',
  tomatoCrate: 'k7_crate_tomato',
  cucumberCrate: 'k7_crate_cucumber',
  bunCrate: 'k7_crate_burger_bun',
  beefCrate: 'k7_crate_beef',
  cheeseCrate: 'k7_crate_cheese',
  pass1: 'k7_pass_1',
  board1: 'k7_board_1',
  board2: 'k7_board_2',
  pass2: 'k7_pass_2',
  chickenCrate: 'k7_crate_chicken',
  potatoCrate: 'k7_crate_potato',
  fryer1: 'k7_fryer_1',
  fryer2: 'k7_fryer_2',
  plate2: 'k7_plate_2',
  trash: 'k7_trash',
  panHob1: 'k7_pan_hob_1',
  panHob2: 'k7_pan_hob_2',
  plate3: 'k7_plate_3',
  plate1: 'k7_plate_1',
  serving: 'k7_serving',
  plateReturn: 'k7_plate_return',
  sink: 'k7_sink'
} as const;
export const KEVIN7_PLATE_RETURN_ID = KEVIN7_STATION_IDS.plateReturn;

export interface Kevin7SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const KEVIN7_SPAWN_POSES_DEV: readonly Kevin7SpawnPoseDev[] = [
  { spawnId: 'k7_spawn_1', x: -2.45, y: KEVIN7_FLOOR_TOP_Y_DEV, z: 1.55, yaw: Math.PI },
  { spawnId: 'k7_spawn_2', x: 2.45, y: KEVIN7_FLOOR_TOP_Y_DEV, z: 1.55, yaw: Math.PI },
  { spawnId: 'k7_spawn_3', x: -2.45, y: KEVIN7_FLOOR_TOP_Y_DEV, z: -1.55, yaw: 0 },
  { spawnId: 'k7_spawn_4', x: 2.45, y: KEVIN7_FLOOR_TOP_Y_DEV, z: -1.55, yaw: 0 }
];

/** Zero-based chef index in seat order. */
export function getKevin7SpawnPose(index: number): Kevin7SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return KEVIN7_SPAWN_POSES_DEV[seat % KEVIN7_SPAWN_POSES_DEV.length];
}

export const KEVIN7_SOURCE_METADATA = {
  layout: 'original_development_layout',
  recipeEvidence: 'shared_base_recipe_catalog',
  dimensionsAndTiming: 'development_values'
} as const;
