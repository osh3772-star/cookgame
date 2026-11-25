/**
 * Tutorial — Onion King's castle intro kitchen (development recreation candidate).
 *
 * The classic Overcooked! 2 opening lesson: take lettuce / tomato from a crate, chop it on a
 * board, put it on a plate, serve it, then wash the returned dirty plate. Authored as an open,
 * friendly royal castle kitchen hall: one connected floor, lanes ≥ 1.4 wide, a small central prep
 * island open on every side. Station counts and every coordinate are DEV values, not measurements;
 * recipes are the existing base salads only.
 */

export const TUTORIAL_COURSE_ID = 'course_tutorial_onion_castle';
export const TUTORIAL_LEVEL_ID = 'tutorial';
export const TUTORIAL_COURSE_TITLE_KO = '튜토리얼 · 양파 왕의 성 주방';
export const TUTORIAL_GRID_STEP_DEV = 0.7;
export const TUTORIAL_STATION_HALF_GRID_DEV = TUTORIAL_GRID_STEP_DEV / 2;
export const TUTORIAL_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const TUTORIAL_RECIPE_IDS = ['base.salad.lettuce', 'base.salad.tomato'] as const;
export const TUTORIAL_CRATE_INGREDIENTS = ['lettuce', 'tomato'] as const;
export const TUTORIAL_RECIPE_STATUS =
  'lettuce salad = chopped lettuce on a plate; tomato salad = chopped lettuce + chopped tomato on a plate' as const;

export const TUTORIAL_ROUND_DURATION_SECONDS_DEV = 240;
/** One connected floor: nothing to fall into (table value kept for the course spec shape). */
export const TUTORIAL_OFF_FLOOR_HAZARD = 'abyss' as const;

export interface TutorialRectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): TutorialRectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const TUTORIAL_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const TUTORIAL_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const TUTORIAL_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const TUTORIAL_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.35,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/**
 * Visual surfaces: the stone hall and the red royal runner along the service lane (between the
 * prep island and the south serving wall — floor only, never under a station).
 */
export const TUTORIAL_FLOOR_RECTS_DEV = {
  hall: rect('tut_castle_hall', -6, 6, -3.9, 3.9),
  royalRunner: rect('tut_royal_runner', -4.9, 4.9, 1.2, 2.3)
} as const;

/** Walkability: the whole hall is one connected floor. */
export const TUTORIAL_WALKABLE_RECTS_DEV: readonly TutorialRectDev[] = [TUTORIAL_FLOOR_RECTS_DEV.hall];

/** Central prep island (3 counters, open on every side). */
export const TUTORIAL_PREP_ISLAND_DEV = {
  z: 0,
  xs: [-0.7, 0, 0.7]
} as const;

export const TUTORIAL_STATION_IDS = {
  lettuceCrate: 'tut_crate_lettuce',
  tomatoCrate: 'tut_crate_tomato',
  northPrep1: 'tut_north_prep_counter_1',
  northPrep2: 'tut_north_prep_counter_2',
  board1: 'tut_board_1',
  board2: 'tut_board_2',
  plate1: 'tut_counter_plate_1',
  plate2: 'tut_counter_plate_2',
  plate3: 'tut_counter_plate_3',
  serving: 'tut_serving',
  plateReturn: 'tut_plate_return',
  sink: 'tut_sink',
  trash: 'tut_trash'
} as const;

export interface TutorialSpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Four chefs around the prep island, clear of every station. */
export const TUTORIAL_SPAWN_POSES_DEV: readonly TutorialSpawnPoseDev[] = [
  { spawnId: 'tut_spawn_1', x: -2.1, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'tut_spawn_2', x: 2.1, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 'tut_spawn_3', x: -2.1, y: 0, z: 1.75, yaw: Math.PI },
  { spawnId: 'tut_spawn_4', x: 2.1, y: 0, z: 1.75, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getTutorialSpawnPose(actorIdOrIndex: string | number): TutorialSpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % TUTORIAL_SPAWN_POSES_DEV.length
    : 0;
  return TUTORIAL_SPAWN_POSES_DEV[index];
}

export const TUTORIAL_SOURCE_METADATA = {
  title: "Tutorial — Onion King's castle intro kitchen (DEV candidate)",
  lessonStatus: 'crate → chop → plate → serve → wash loop with lettuce / tomato salads',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: TUTORIAL_RECIPE_STATUS
} as const;
