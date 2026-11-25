/**
 * Kevin 2 — burger & fry bonus kitchen (development recreation candidate).
 *
 * Two diner wings split by an open drop: the west wing grills burgers (bun / beef / cheese /
 * lettuce / tomato crates, two pan hobs, a chopping board, trash) and the east wing fries and serves
 * (potato / chicken crates, two deep fryers, a chopping board, serving, three clean plates, plate
 * return, sink). Two wide platforms (1.05) bridge the drop. Every coordinate and count is an
 * authored DEV value, not a measurement; recipes are existing base recipes only.
 */

export const KEVIN2_COURSE_ID = 'course_kevin_2_burger_fry';
export const KEVIN2_LEVEL_ID = 'kevin-2';
export const KEVIN2_COURSE_TITLE_KO = 'Kevin 2 · 버거 & 튀김 보너스 주방';
export const KEVIN2_GRID_STEP_DEV = 0.7;
export const KEVIN2_STATION_HALF_GRID_DEV = KEVIN2_GRID_STEP_DEV / 2;
export const KEVIN2_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const KEVIN2_RECIPE_IDS = [
  'base.burger.cheese',
  'base.burger.lettuce_tomato',
  'base.fried.potato',
  'base.fried.chicken',
  'base.fried.combo'
] as const;
export const KEVIN2_CRATE_INGREDIENTS = [
  'burger_bun',
  'beef',
  'cheese',
  'lettuce',
  'tomato',
  'potato',
  'chicken'
] as const;
export const KEVIN2_RECIPE_STATUS =
  'burger = bun + pan-fried chopped beef + chopped cheese / (lettuce + tomato); fried = chopped potato / chicken deep-fried (combo = both)' as const;

export const KEVIN2_ROUND_DURATION_SECONDS_DEV = 240;
export const KEVIN2_OFF_FLOOR_HAZARD = 'abyss' as const;

export interface Kevin2RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Kevin2RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const KEVIN2_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const KEVIN2_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const KEVIN2_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const KEVIN2_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.85,
  maxY: 2.25,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Platforms overlap the wing edges by 0.1 so the walkable union has no seam. */
export const KEVIN2_FLOOR_RECTS_DEV = {
  westWing: rect('k2_west_burger_wing', -6, -1.05, -3.9, 3.9),
  eastWing: rect('k2_east_fry_wing', 1.05, 6, -3.9, 3.9),
  northPlatform: rect('k2_platform_north', -1.15, 1.15, -2.8, -1.75),
  southPlatform: rect('k2_platform_south', -1.15, 1.15, 1.75, 2.8)
} as const;

export const KEVIN2_WALKABLE_RECTS_DEV: readonly Kevin2RectDev[] = Object.values(KEVIN2_FLOOR_RECTS_DEV);

/** The open drop between the wings (off floor is the abyss hazard). */
export const KEVIN2_DROP_RECT_DEV = rect('k2_drop', -1.05, 1.05, -3.9, 3.9);

export const KEVIN2_STATION_IDS = {
  bunCrate: 'k2_crate_burger_bun',
  beefCrate: 'k2_crate_beef',
  cheeseCrate: 'k2_crate_cheese',
  lettuceCrate: 'k2_crate_lettuce',
  tomatoCrate: 'k2_crate_tomato',
  panHob1: 'k2_pan_hob_1',
  panHob2: 'k2_pan_hob_2',
  board1: 'k2_board_1',
  trash: 'k2_trash',
  westIsland1: 'k2_west_island_counter_1',
  westIsland2: 'k2_west_island_counter_2',
  fryer1: 'k2_fryer_1',
  fryer2: 'k2_fryer_2',
  serving: 'k2_serving',
  plate1: 'k2_counter_plate_1',
  plate2: 'k2_counter_plate_2',
  plate3: 'k2_counter_plate_3',
  plateReturn: 'k2_plate_return',
  sink: 'k2_sink',
  potatoCrate: 'k2_crate_potato',
  chickenCrate: 'k2_crate_chicken',
  board2: 'k2_board_2',
  eastIsland1: 'k2_east_island_counter_1',
  eastIsland2: 'k2_east_island_counter_2'
} as const;

export interface Kevin2SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per wing, in open floor clear of every station. */
export const KEVIN2_SPAWN_POSES_DEV: readonly Kevin2SpawnPoseDev[] = [
  { spawnId: 'k2_spawn_1', x: -2.1, y: 0, z: -1.4, yaw: 0 },
  { spawnId: 'k2_spawn_2', x: 2.1, y: 0, z: -1.4, yaw: 0 },
  { spawnId: 'k2_spawn_3', x: -2.1, y: 0, z: 1.4, yaw: Math.PI },
  { spawnId: 'k2_spawn_4', x: 2.1, y: 0, z: 1.4, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getKevin2SpawnPose(actorIdOrIndex: string | number): Kevin2SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % KEVIN2_SPAWN_POSES_DEV.length
    : 0;
  return KEVIN2_SPAWN_POSES_DEV[index];
}

export const KEVIN2_SOURCE_METADATA = {
  title: 'Kevin 2 burger & fry bonus kitchen (DEV candidate)',
  layoutStatus: 'west burger wing and east fry/serve wing joined by two platforms over a drop; authored, not measured',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: KEVIN2_RECIPE_STATUS
} as const;
