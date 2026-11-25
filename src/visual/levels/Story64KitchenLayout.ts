/**
 * Original castle kitchen for campaign slot 6-4.
 * Two elevated platforms share a wider southern bridge and a separate, offset northern crossing.
 * Dimensions and time limits are authored development values.
 */
export const STORY64_COURSE_ID = 'course_story_6_4_sky_dumpling_pizza';
export const STORY64_LEVEL_ID = 'story-6-4';
export const STORY64_COURSE_TITLE_KO = '스토리 6-4 · 만두 & 피자 마법 주방';
export const STORY64_GRID_STEP_DEV = 0.7;
export const STORY64_STATION_HALF_GRID_DEV = STORY64_GRID_STEP_DEV / 2;
export const STORY64_FLOOR_TOP_Y_DEV = 0;
export const STORY64_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY64_OFF_FLOOR_HAZARD = 'abyss' as const;

export const STORY64_RECIPE_IDS = [
  'base.dumpling.beef',
  'base.dumpling.carrot',
  'base.pizza.cheese',
  'base.pizza.pepperoni'
] as const;
export const STORY64_CRATE_INGREDIENTS = ['flour', 'beef', 'carrot', 'pizza_dough', 'tomato', 'cheese', 'pepperoni'] as const;

export const STORY64_ROOM_BOUNDS_DEV = { minX: -6.65, maxX: 6.65, minZ: -4.55, maxZ: 4.55 } as const;
export const STORY64_MOVEMENT_BOUNDS_DEV = { minX: -6.35, maxX: 6.35, minZ: -4.25, maxZ: 4.25 } as const;
export const STORY64_THROW_BOUNDS_DEV = { minX: -6.05, maxX: 6.05, minZ: -3.95, maxZ: 3.95 } as const;
export const STORY64_VIEW_BOUNDS_DEV = {
  minX: -6.8, maxX: 6.8, minY: -0.6, maxY: 2.2, minZ: -4.75, maxZ: 4.7
} as const;

export interface Story64RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY64_FLOOR_RECTS_DEV = {
  dumplingDeck: { id: 's64_floor_dumpling_deck', minX: -6.65, maxX: -1.15, minZ: -4.55, maxZ: 4.55 },
  pizzaDeck: { id: 's64_floor_pizza_deck', minX: 1.15, maxX: 6.65, minZ: -4.55, maxZ: 4.55 },
  northBridge: { id: 's64_floor_north_bridge', minX: -1.15, maxX: 1.15, minZ: -3.75, maxZ: -1.75 },
  southBridge: { id: 's64_floor_south_bridge', minX: -1.15, maxX: 1.15, minZ: 1.7, maxZ: 3.95 }
} as const satisfies Readonly<Record<string, Story64RectDev>>;

export const STORY64_WALKABLE_RECTS_DEV: readonly Story64RectDev[] = Object.values(STORY64_FLOOR_RECTS_DEV);

export const STORY64_STATION_IDS = {
  flourCrate: 's64_crate_flour',
  beefCrate: 's64_crate_beef',
  carrotCrate: 's64_crate_carrot',
  pizzaDoughCrate: 's64_crate_pizza_dough',
  tomatoCrate: 's64_crate_tomato',
  cheeseCrate: 's64_crate_cheese',
  pepperoniCrate: 's64_crate_pepperoni',
  mixer1: 's64_mixer_1',
  mixer2: 's64_mixer_2',
  steamer1: 's64_steamer_1',
  steamer2: 's64_steamer_2',
  oven1: 's64_oven_1',
  oven2: 's64_oven_2',
  board1: 's64_board_1',
  board2: 's64_board_2',
  plate1: 's64_plate_1',
  plate2: 's64_plate_2',
  plate3: 's64_plate_3',
  sink: 's64_sink',
  serving: 's64_serving',
  trash: 's64_trash',
  plateReturn: 's64_plate_return'
} as const;
export const STORY64_PLATE_RETURN_ID = STORY64_STATION_IDS.plateReturn;

export interface Story64SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY64_SPAWN_POSES_DEV: readonly Story64SpawnPoseDev[] = [
  { spawnId: 's64_spawn_1', x: -3.6, y: STORY64_FLOOR_TOP_Y_DEV, z: 1.15, yaw: Math.PI / 2 },
  { spawnId: 's64_spawn_2', x: 3.6, y: STORY64_FLOOR_TOP_Y_DEV, z: 1.15, yaw: -Math.PI / 2 },
  { spawnId: 's64_spawn_3', x: -3.6, y: STORY64_FLOOR_TOP_Y_DEV, z: -1.15, yaw: Math.PI / 2 },
  { spawnId: 's64_spawn_4', x: 3.6, y: STORY64_FLOOR_TOP_Y_DEV, z: -1.15, yaw: -Math.PI / 2 }
];

/** Zero-based chef index in seat order. */
export function getStory64SpawnPose(index: number): Story64SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return STORY64_SPAWN_POSES_DEV[seat % STORY64_SPAWN_POSES_DEV.length];
}

export const STORY64_SOURCE_METADATA = {
  layout: 'original_development_layout',
  recipes: 'shared_base_recipe_catalog',
  dimensionsAndTiming: 'development_values'
} as const;
