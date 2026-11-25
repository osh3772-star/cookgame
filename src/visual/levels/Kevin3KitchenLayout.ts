/**
 * Kevin 3 — pasta & pizza express bonus kitchen (development recreation candidate).
 *
 * Twin-wing kitchen around a central pass-through island: the west wing bakes pizzas (dough /
 * tomato / cheese / pepperoni crates, two ovens, two chopping boards), the east wing cooks pasta
 * (pasta / fish / shrimp crates, two pot hobs, two pan hobs, trash, sink) and the south wall serves
 * (three clean plates, serving, plate return). One connected floor, central 7-counter island open
 * at both ends. Every coordinate and count is an authored DEV value, not a measurement; recipes
 * are existing base recipes only.
 */

export const KEVIN3_COURSE_ID = 'course_kevin_3_pasta_pizza';
export const KEVIN3_LEVEL_ID = 'kevin-3';
export const KEVIN3_COURSE_TITLE_KO = 'Kevin 3 · 파스타 & 피자 특급 주방';
export const KEVIN3_GRID_STEP_DEV = 0.7;
export const KEVIN3_STATION_HALF_GRID_DEV = KEVIN3_GRID_STEP_DEV / 2;
export const KEVIN3_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const KEVIN3_RECIPE_IDS = [
  'base.pasta.tomato',
  'base.pasta.seafood',
  'base.pizza.cheese',
  'base.pizza.pepperoni'
] as const;
export const KEVIN3_CRATE_INGREDIENTS = [
  'pasta',
  'tomato',
  'fish',
  'shrimp',
  'pizza_dough',
  'cheese',
  'pepperoni'
] as const;
export const KEVIN3_RECIPE_STATUS =
  'pasta = boiled pasta + pan-fried chopped tomato / (fish + shrimp); pizza = chopped dough + tomato + cheese (+ pepperoni) on a plate, baked' as const;

export const KEVIN3_ROUND_DURATION_SECONDS_DEV = 240;
/** One connected floor: nothing to fall into (table value kept for the course spec shape). */
export const KEVIN3_OFF_FLOOR_HAZARD = 'abyss' as const;

export interface Kevin3RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Kevin3RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const KEVIN3_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const KEVIN3_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const KEVIN3_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const KEVIN3_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.25,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Visual zones: pizza wing, pasta wing, south service strip, seam under the central island. */
export const KEVIN3_FLOOR_RECTS_DEV = {
  westWing: rect('k3_west_pizza_wing', -6, 0, -3.9, 2.45),
  eastWing: rect('k3_east_pasta_wing', 0, 6, -3.9, 2.45),
  serviceStrip: rect('k3_south_service', -6, 6, 2.45, 3.9),
  islandSeam: rect('k3_island_seam', -2.45, 2.45, -0.35, 0.35)
} as const;

/** Walkability: the whole hall is one connected floor (central island open at both ends). */
export const KEVIN3_WALKABLE_RECTS_DEV: readonly Kevin3RectDev[] = [rect('k3_hall', -6, 6, -3.9, 3.9)];

/** Central pass-through island row. */
export const KEVIN3_ISLAND_ROW_DEV = {
  z: 0,
  xs: [-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1]
} as const;

export const KEVIN3_STATION_IDS = {
  oven1: 'k3_oven_1',
  oven2: 'k3_oven_2',
  board1: 'k3_board_1',
  board2: 'k3_board_2',
  doughCrate: 'k3_crate_pizza_dough',
  tomatoCrate: 'k3_crate_tomato',
  cheeseCrate: 'k3_crate_cheese',
  pepperoniCrate: 'k3_crate_pepperoni',
  potHob1: 'k3_pot_hob_1',
  potHob2: 'k3_pot_hob_2',
  panHob1: 'k3_pan_hob_1',
  panHob2: 'k3_pan_hob_2',
  pastaCrate: 'k3_crate_pasta',
  fishCrate: 'k3_crate_fish',
  shrimpCrate: 'k3_crate_shrimp',
  trash: 'k3_trash',
  sink: 'k3_sink',
  plate1: 'k3_counter_plate_1',
  plate2: 'k3_counter_plate_2',
  plate3: 'k3_counter_plate_3',
  serving: 'k3_serving',
  plateReturn: 'k3_plate_return'
} as const;

export interface Kevin3SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per wing, either side of the central island, clear of every station. */
export const KEVIN3_SPAWN_POSES_DEV: readonly Kevin3SpawnPoseDev[] = [
  { spawnId: 'k3_spawn_1', x: -1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'k3_spawn_2', x: 1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'k3_spawn_3', x: -1.4, y: 0, z: 1.75, yaw: Math.PI },
  { spawnId: 'k3_spawn_4', x: 1.4, y: 0, z: 1.75, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getKevin3SpawnPose(actorIdOrIndex: string | number): Kevin3SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % KEVIN3_SPAWN_POSES_DEV.length
    : 0;
  return KEVIN3_SPAWN_POSES_DEV[index];
}

export const KEVIN3_SOURCE_METADATA = {
  title: 'Kevin 3 pasta & pizza express bonus kitchen (DEV candidate)',
  layoutStatus: 'pizza wing / pasta wing / south service around an open-ended central island; authored, not measured',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: KEVIN3_RECIPE_STATUS
} as const;
