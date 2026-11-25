/**
 * Kevin 1 — high-tempo sashimi & sushi bonus kitchen (development recreation candidate).
 *
 * Compact two-wing kitchen around an open-ended central prep island: the west wing cooks rice
 * (rice / nori / cucumber crates, two rice pot hobs), the east wing cuts fish (fish / shrimp crates,
 * three chopping boards on the north wall, trash, sink) and the south wall serves (three clean
 * plates, serving, plate return). One connected floor, lanes ≥ 1.05. Every coordinate and count
 * is an authored DEV value, not a measurement; recipes are existing base recipes only.
 */

export const KEVIN1_COURSE_ID = 'course_kevin_1_sashimi_sushi';
export const KEVIN1_LEVEL_ID = 'kevin-1';
export const KEVIN1_COURSE_TITLE_KO = 'Kevin 1 · 고속 사시미 & 초밥 주방';
export const KEVIN1_GRID_STEP_DEV = 0.7;
export const KEVIN1_STATION_HALF_GRID_DEV = KEVIN1_GRID_STEP_DEV / 2;
export const KEVIN1_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const KEVIN1_RECIPE_IDS = [
  'base.sashimi.fish',
  'base.sashimi.shrimp',
  'base.sushi.fish',
  'base.sushi.cucumber',
  'base.sushi.mixed'
] as const;
export const KEVIN1_CRATE_INGREDIENTS = ['fish', 'shrimp', 'rice', 'nori', 'cucumber'] as const;
export const KEVIN1_RECIPE_STATUS =
  'sashimi = chopped fish / shrimp on a plate; sushi = boiled rice + nori + chopped fish and/or cucumber' as const;

export const KEVIN1_ROUND_DURATION_SECONDS_DEV = 240;
/** One connected floor: nothing to fall into (table value kept for the course spec shape). */
export const KEVIN1_OFF_FLOOR_HAZARD = 'abyss' as const;

export interface Kevin1RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Kevin1RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const KEVIN1_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const KEVIN1_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const KEVIN1_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const KEVIN1_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.25,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Visual surfaces: the wooden sushi-bar hall and the trimmed bar inset around the central island. */
export const KEVIN1_FLOOR_RECTS_DEV = {
  hall: rect('k1_sushi_bar_hall', -6, 6, -3.9, 3.9),
  barInset: rect('k1_bar_inset', -2.8, 2.8, -1.05, 1.05)
} as const;

/**
 * Thin trim strips framing the bar inset (floor level). They sit in the open lanes around the
 * island, never under a station footprint (island counters span z = ±0.35, x = ±2.45).
 */
export const KEVIN1_TRIM_RECTS_DEV: readonly Kevin1RectDev[] = [
  rect('k1_trim_north', -2.8, 2.8, -1.05, -0.95),
  rect('k1_trim_south', -2.8, 2.8, 0.95, 1.05),
  rect('k1_trim_west', -2.8, -2.7, -1.05, 1.05),
  rect('k1_trim_east', 2.7, 2.8, -1.05, 1.05)
];

/** Walkability: the whole hall is one connected floor (central island open at both ends). */
export const KEVIN1_WALKABLE_RECTS_DEV: readonly Kevin1RectDev[] = [KEVIN1_FLOOR_RECTS_DEV.hall];

/** Central prep island row. */
export const KEVIN1_ISLAND_ROW_DEV = {
  z: 0,
  xs: [-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1]
} as const;

export const KEVIN1_STATION_IDS = {
  potHob1: 'k1_pot_hob_1',
  potHob2: 'k1_pot_hob_2',
  board1: 'k1_board_1',
  board2: 'k1_board_2',
  board3: 'k1_board_3',
  riceCrate: 'k1_crate_rice',
  noriCrate: 'k1_crate_nori',
  cucumberCrate: 'k1_crate_cucumber',
  fishCrate: 'k1_crate_fish',
  shrimpCrate: 'k1_crate_shrimp',
  trash: 'k1_trash',
  sink: 'k1_sink',
  plate1: 'k1_counter_plate_1',
  plate2: 'k1_counter_plate_2',
  plate3: 'k1_counter_plate_3',
  serving: 'k1_serving',
  plateReturn: 'k1_plate_return'
} as const;

export interface Kevin1SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per wing, either side of the central island, clear of every station. */
export const KEVIN1_SPAWN_POSES_DEV: readonly Kevin1SpawnPoseDev[] = [
  { spawnId: 'k1_spawn_1', x: -1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'k1_spawn_2', x: 1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'k1_spawn_3', x: -1.4, y: 0, z: 1.75, yaw: Math.PI },
  { spawnId: 'k1_spawn_4', x: 1.4, y: 0, z: 1.75, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getKevin1SpawnPose(actorIdOrIndex: string | number): Kevin1SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % KEVIN1_SPAWN_POSES_DEV.length
    : 0;
  return KEVIN1_SPAWN_POSES_DEV[index];
}

export const KEVIN1_SOURCE_METADATA = {
  title: 'Kevin 1 high-tempo sashimi & sushi bonus kitchen (DEV candidate)',
  layoutStatus: 'rice wing / fish wing / south service around an open-ended central island; authored, not measured',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: KEVIN1_RECIPE_STATUS
} as const;
