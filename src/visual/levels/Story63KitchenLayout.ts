/**
 * Original castle kitchen for campaign slot 6-3.
 * An open-ended prep island divides a single stone hall into a west burger lane and an east pasta lane.
 * Dimensions and time limits are authored development values.
 */
export const STORY63_COURSE_ID = 'course_story_6_3_castle_feast';
export const STORY63_LEVEL_ID = 'story-6-3';
export const STORY63_COURSE_TITLE_KO = '스토리 6-3 · 마법성 버거 & 파스타 주방';
export const STORY63_GRID_STEP_DEV = 0.7;
export const STORY63_STATION_HALF_GRID_DEV = STORY63_GRID_STEP_DEV / 2;
export const STORY63_FLOOR_TOP_Y_DEV = 0;
export const STORY63_ROUND_DURATION_SECONDS_DEV = 240;

export const STORY63_RECIPE_IDS = [
  'base.burger.cheese_lettuce',
  'base.burger.lettuce_tomato',
  'base.pasta.beef',
  'base.pasta.mushroom'
] as const;
export const STORY63_CRATE_INGREDIENTS = ['burger_bun', 'beef', 'cheese', 'lettuce', 'tomato', 'pasta', 'mushroom'] as const;

export const STORY63_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.55, maxZ: 4.55 } as const;
export const STORY63_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -4.25, maxZ: 4.25 } as const;
export const STORY63_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.95, maxZ: 3.95 } as const;
export const STORY63_VIEW_BOUNDS_DEV = {
  minX: -6.45, maxX: 6.45, minY: -0.3, maxY: 2.2, minZ: -4.75, maxZ: 4.7
} as const;

export interface Story63RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY63_FLOOR_RECTS_DEV = {
  hall: { id: 's63_floor_hall', ...STORY63_ROOM_BOUNDS_DEV },
  westHall: { id: 's63_floor_west_hall', minX: -6.3, maxX: -0.9, minZ: -4.55, maxZ: 4.55 },
  prepAisle: { id: 's63_floor_prep_aisle', minX: -0.9, maxX: 0.9, minZ: -4.55, maxZ: 4.55 },
  eastHall: { id: 's63_floor_east_hall', minX: 0.9, maxX: 6.3, minZ: -4.55, maxZ: 4.55 }
} as const satisfies Readonly<Record<string, Story63RectDev>>;

export const STORY63_WALKABLE_RECTS_DEV: readonly Story63RectDev[] = [STORY63_FLOOR_RECTS_DEV.hall];

export const STORY63_STATION_IDS = {
  burgerBunCrate: 's63_crate_burger_bun',
  beefCrate: 's63_crate_beef',
  cheeseCrate: 's63_crate_cheese',
  lettuceCrate: 's63_crate_lettuce',
  tomatoCrate: 's63_crate_tomato',
  pastaCrate: 's63_crate_pasta',
  mushroomCrate: 's63_crate_mushroom',
  pot1: 's63_pot_1',
  pot2: 's63_pot_2',
  pan1: 's63_pan_1',
  pan2: 's63_pan_2',
  prepNorth: 's63_prep_north',
  prepSouth: 's63_prep_south',
  board1: 's63_board_1',
  board2: 's63_board_2',
  plate1: 's63_plate_1',
  plate2: 's63_plate_2',
  plate3: 's63_plate_3',
  sink: 's63_sink',
  serving: 's63_serving',
  trash: 's63_trash',
  plateReturn: 's63_plate_return'
} as const;
export const STORY63_PLATE_RETURN_ID = STORY63_STATION_IDS.plateReturn;

export interface Story63SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY63_SPAWN_POSES_DEV: readonly Story63SpawnPoseDev[] = [
  { spawnId: 's63_spawn_1', x: -2.3, y: STORY63_FLOOR_TOP_Y_DEV, z: 1.5, yaw: Math.PI / 2 },
  { spawnId: 's63_spawn_2', x: 2.3, y: STORY63_FLOOR_TOP_Y_DEV, z: 1.5, yaw: -Math.PI / 2 },
  { spawnId: 's63_spawn_3', x: -2.3, y: STORY63_FLOOR_TOP_Y_DEV, z: -1.5, yaw: Math.PI / 2 },
  { spawnId: 's63_spawn_4', x: 2.3, y: STORY63_FLOOR_TOP_Y_DEV, z: -1.5, yaw: -Math.PI / 2 }
];

/** Zero-based chef index in seat order. */
export function getStory63SpawnPose(index: number): Story63SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return STORY63_SPAWN_POSES_DEV[seat % STORY63_SPAWN_POSES_DEV.length];
}

export const STORY63_SOURCE_METADATA = {
  layout: 'original_development_layout',
  recipes: 'shared_base_recipe_catalog',
  dimensionsAndTiming: 'development_values'
} as const;
