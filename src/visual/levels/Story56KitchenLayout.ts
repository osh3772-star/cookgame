/**
 * Story 5-6 — World 5 finale kitchen (development recreation candidate).
 *
 * Twin-wing kitchen around a central pass-through island: the west wing bakes pizzas (dough /
 * tomato / cheese / pepperoni / chicken crates, two ovens, two chopping boards), the east wing
 * builds burritos (tortilla / rice / beef crates, a rice pot hob, two pan hobs, trash, sink) and the
 * south wall serves (three clean plates, serving, plate return). The central 7-counter island row
 * is open at both ends; the hall is one connected floor (no fall hazard). Every coordinate and
 * count is an authored DEV value, not a measurement; recipes are existing base recipes only.
 */

export const STORY56_COURSE_ID = 'course_story_5_6_world5_finale';
export const STORY56_LEVEL_ID = 'story-5-6';
export const STORY56_COURSE_TITLE_KO = '스토리 5-6 · 월드 5 종합 주방';
export const STORY56_GRID_STEP_DEV = 0.7;
export const STORY56_STATION_HALF_GRID_DEV = STORY56_GRID_STEP_DEV / 2;
export const STORY56_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const STORY56_RECIPE_IDS = [
  'base.pizza.cheese',
  'base.pizza.pepperoni',
  'base.pizza.chicken',
  'base.burrito.beef',
  'base.burrito.chicken'
] as const;
export const STORY56_CRATE_INGREDIENTS = [
  'pizza_dough',
  'tomato',
  'cheese',
  'pepperoni',
  'chicken',
  'beef',
  'tortilla',
  'rice'
] as const;
export const STORY56_RECIPE_STATUS =
  'pizza = chopped dough + tomato + cheese (+ pepperoni / chicken) on a plate, baked in an oven; burrito = tortilla + boiled rice + pan-fried chopped beef / chicken' as const;

export const STORY56_ROUND_DURATION_SECONDS_DEV = 240;
/** One connected floor: nothing to fall into (table value kept for the course spec shape). */
export const STORY56_OFF_FLOOR_HAZARD = 'abyss' as const;

export interface Story56RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Story56RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const STORY56_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const STORY56_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const STORY56_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const STORY56_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.35,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Visual zones: pizza wing, burrito wing, south service strip, seam under the central island. */
export const STORY56_FLOOR_RECTS_DEV = {
  westWing: rect('s56_west_pizza_wing', -6, 0, -3.9, 2.45),
  eastWing: rect('s56_east_burrito_wing', 0, 6, -3.9, 2.45),
  serviceStrip: rect('s56_south_service', -6, 6, 2.45, 3.9),
  islandSeam: rect('s56_island_seam', -2.45, 2.45, -0.35, 0.35)
} as const;

/** Walkability: the whole hall is one connected floor (central island open at both ends). */
export const STORY56_WALKABLE_RECTS_DEV: readonly Story56RectDev[] = [rect('s56_hall', -6, 6, -3.9, 3.9)];

/** Central pass-through island row. */
export const STORY56_ISLAND_ROW_DEV = {
  z: 0,
  xs: [-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1]
} as const;

export const STORY56_STATION_IDS = {
  doughCrate: 's56_crate_pizza_dough',
  tomatoCrate: 's56_crate_tomato',
  cheeseCrate: 's56_crate_cheese',
  pepperoniCrate: 's56_crate_pepperoni',
  chickenCrate: 's56_crate_chicken',
  oven1: 's56_oven_1',
  oven2: 's56_oven_2',
  board1: 's56_board_1',
  board2: 's56_board_2',
  tortillaCrate: 's56_crate_tortilla',
  riceCrate: 's56_crate_rice',
  beefCrate: 's56_crate_beef',
  potHob: 's56_pot_hob_1',
  panHob1: 's56_pan_hob_1',
  panHob2: 's56_pan_hob_2',
  trash: 's56_trash',
  sink: 's56_sink',
  plate1: 's56_counter_plate_1',
  plate2: 's56_counter_plate_2',
  plate3: 's56_counter_plate_3',
  serving: 's56_serving',
  plateReturn: 's56_plate_return'
} as const;

export interface Story56SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per wing, either side of the central island, clear of every station. */
export const STORY56_SPAWN_POSES_DEV: readonly Story56SpawnPoseDev[] = [
  { spawnId: 's56_spawn_1', x: -1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 's56_spawn_2', x: 1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 's56_spawn_3', x: -1.4, y: 0, z: 1.75, yaw: Math.PI },
  { spawnId: 's56_spawn_4', x: 1.4, y: 0, z: 1.75, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getStory56SpawnPose(actorIdOrIndex: string | number): Story56SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % STORY56_SPAWN_POSES_DEV.length
    : 0;
  return STORY56_SPAWN_POSES_DEV[index];
}

export const STORY56_SOURCE_METADATA = {
  title: 'Story 5-6 World 5 finale kitchen (DEV candidate)',
  layoutStatus: 'pizza wing / burrito wing / south service around an open-ended central island; authored, not measured',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: STORY56_RECIPE_STATUS
} as const;
