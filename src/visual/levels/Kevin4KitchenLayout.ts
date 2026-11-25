/**
 * Kevin 4 — mine burrito & pancake bonus kitchen (development recreation candidate).
 *
 * Twin-wing mine kitchen around a central pass-through island: the west wing mixes pancake batter
 * (flour / egg / chocolate crates, two stand mixers, two chopping boards), the east wing builds
 * burritos (tortilla / rice / beef / chicken / mushroom crates, a rice pot hob, two pan hobs shared
 * with the pancakes, trash, sink) and the south wall serves (three clean plates, serving, plate
 * return). One connected floor, central 7-counter island open at both ends. Every coordinate and
 * count is an authored DEV value, not a measurement; recipes are existing base recipes only.
 */

export const KEVIN4_COURSE_ID = 'course_kevin_4_burrito_mine';
export const KEVIN4_LEVEL_ID = 'kevin-4';
export const KEVIN4_COURSE_TITLE_KO = 'Kevin 4 · 광산 부리토 & 팬케이크 주방';
export const KEVIN4_GRID_STEP_DEV = 0.7;
export const KEVIN4_STATION_HALF_GRID_DEV = KEVIN4_GRID_STEP_DEV / 2;
export const KEVIN4_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const KEVIN4_RECIPE_IDS = [
  'base.burrito.beef',
  'base.burrito.chicken',
  'base.burrito.mushroom',
  'base.pancake.plain',
  'base.pancake.chocolate'
] as const;
export const KEVIN4_CRATE_INGREDIENTS = [
  'tortilla',
  'rice',
  'beef',
  'chicken',
  'mushroom',
  'flour',
  'egg',
  'chocolate'
] as const;
export const KEVIN4_RECIPE_STATUS =
  'burrito = tortilla + boiled rice + pan-fried chopped beef / chicken / mushroom; pancake = flour + egg (+ chopped chocolate) mixed, then pan-cooked' as const;

export const KEVIN4_ROUND_DURATION_SECONDS_DEV = 240;
/** One connected floor: nothing to fall into (table value kept for the course spec shape). */
export const KEVIN4_OFF_FLOOR_HAZARD = 'abyss' as const;

export interface Kevin4RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Kevin4RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const KEVIN4_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const KEVIN4_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const KEVIN4_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const KEVIN4_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.25,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Visual zones: pancake wing, burrito wing, south service strip, seam under the central island. */
export const KEVIN4_FLOOR_RECTS_DEV = {
  westWing: rect('k4_west_pancake_wing', -6, 0, -3.9, 2.45),
  eastWing: rect('k4_east_burrito_wing', 0, 6, -3.9, 2.45),
  serviceStrip: rect('k4_south_service', -6, 6, 2.45, 3.9),
  islandSeam: rect('k4_island_seam', -2.45, 2.45, -0.35, 0.35)
} as const;

/** Walkability: the whole mine hall is one connected floor (central island open at both ends). */
export const KEVIN4_WALKABLE_RECTS_DEV: readonly Kevin4RectDev[] = [rect('k4_hall', -6, 6, -3.9, 3.9)];

/** Central pass-through island row. */
export const KEVIN4_ISLAND_ROW_DEV = {
  z: 0,
  xs: [-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1]
} as const;

export const KEVIN4_STATION_IDS = {
  mixer1: 'k4_mixer_1',
  mixer2: 'k4_mixer_2',
  board1: 'k4_board_1',
  board2: 'k4_board_2',
  flourCrate: 'k4_crate_flour',
  eggCrate: 'k4_crate_egg',
  chocolateCrate: 'k4_crate_chocolate',
  potHob: 'k4_pot_hob_1',
  panHob1: 'k4_pan_hob_1',
  panHob2: 'k4_pan_hob_2',
  tortillaCrate: 'k4_crate_tortilla',
  riceCrate: 'k4_crate_rice',
  beefCrate: 'k4_crate_beef',
  chickenCrate: 'k4_crate_chicken',
  mushroomCrate: 'k4_crate_mushroom',
  trash: 'k4_trash',
  sink: 'k4_sink',
  plate1: 'k4_counter_plate_1',
  plate2: 'k4_counter_plate_2',
  plate3: 'k4_counter_plate_3',
  serving: 'k4_serving',
  plateReturn: 'k4_plate_return'
} as const;

export interface Kevin4SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per wing, either side of the central island, clear of every station. */
export const KEVIN4_SPAWN_POSES_DEV: readonly Kevin4SpawnPoseDev[] = [
  { spawnId: 'k4_spawn_1', x: -1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'k4_spawn_2', x: 1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'k4_spawn_3', x: -1.4, y: 0, z: 1.75, yaw: Math.PI },
  { spawnId: 'k4_spawn_4', x: 1.4, y: 0, z: 1.75, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getKevin4SpawnPose(actorIdOrIndex: string | number): Kevin4SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % KEVIN4_SPAWN_POSES_DEV.length
    : 0;
  return KEVIN4_SPAWN_POSES_DEV[index];
}

export const KEVIN4_SOURCE_METADATA = {
  title: 'Kevin 4 mine burrito & pancake bonus kitchen (DEV candidate)',
  layoutStatus: 'pancake wing / burrito wing / south service around an open-ended central island; authored, not measured',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: KEVIN4_RECIPE_STATUS
} as const;
