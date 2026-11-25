/**
 * Story 6-6 — Unbread Finale Kitchen layout constants (DEV candidate, completes World 6).
 */
export const STORY66_COURSE_ID = 'course_story_6_6_unbread_finale';
export const STORY66_LEVEL_ID = 'story-6-6';
export const STORY66_COURSE_TITLE_KO = '스토리 6-6 · 언브레드 최종 결전 주방';

export const STORY66_GRID_STEP_DEV = 0.7;
export const STORY66_STATION_HALF_GRID_DEV = STORY66_GRID_STEP_DEV / 2;
export const STORY66_FLOOR_TOP_Y_DEV = 0;
export const STORY66_ROUND_DURATION_SECONDS_DEV = 300;

export const STORY66_RECIPE_IDS = [
  'base.burger.cheese',
  'base.pizza.cheese',
  'base.pasta.tomato',
  'base.pancake.chocolate',
  'base.cake.carrot'
] as const;

export const STORY66_CRATE_INGREDIENTS = [
  'burger_bun',
  'beef',
  'cheese',
  'pizza_dough',
  'tomato',
  'pasta',
  'flour',
  'egg',
  'honey',
  'chocolate',
  'carrot'
] as const;

export const STORY66_ROOM_BOUNDS_DEV = { minX: -7.7, maxX: 7.7, minZ: -4.55, maxZ: 4.55 } as const;
export const STORY66_MOVEMENT_BOUNDS_DEV = { minX: -7.0, maxX: 7.0, minZ: -3.85, maxZ: 3.85 } as const;
export const STORY66_THROW_BOUNDS_DEV = { minX: -6.65, maxX: 6.65, minZ: -3.5, maxZ: 3.5 } as const;
export const STORY66_VIEW_BOUNDS_DEV = {
  minX: -7.85,
  maxX: 7.85,
  minY: -0.35,
  maxY: 2.35,
  minZ: -4.75,
  maxZ: 4.7
} as const;

export interface Story66RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const STORY66_FLOOR_RECTS_DEV = {
  hall: { id: 's66_floor_grand_hall', ...STORY66_ROOM_BOUNDS_DEV },
  northHall: { id: 's66_floor_north_hall', minX: -7.0, maxX: 7.0, minZ: -3.85, maxZ: -0.35 },
  southHall: { id: 's66_floor_south_hall', minX: -7.0, maxX: 7.0, minZ: 0.35, maxZ: 3.85 },
  royalRunner: { id: 's66_floor_royal_runner', minX: -6.2, maxX: 6.2, minZ: -1.85, maxZ: 1.85 }
} as const satisfies Readonly<Record<string, Story66RectDev>>;

export const STORY66_WALKABLE_RECTS_DEV: readonly Story66RectDev[] = [
  { id: 's66_walkable_grand_hall', ...STORY66_MOVEMENT_BOUNDS_DEV }
];

export const STORY66_STATION_IDS = {
  oven1: 's66_oven_1',
  oven2: 's66_oven_2',
  hobPot1: 's66_hob_pot_1',
  pan1: 's66_pan_1',
  pan2: 's66_pan_2',
  serving: 's66_serving',
  plateReturn: 's66_plate_return',
  sink: 's66_sink',
  trash: 's66_trash',
  board1: 's66_board_1',
  board2: 's66_board_2',
  plate1: 's66_plate_1',
  plate2: 's66_plate_2',
  plate3: 's66_plate_3',
  plate4: 's66_plate_4',
  mixer1: 's66_mixer_1',
  mixer2: 's66_mixer_2',
  burgerBunCrate: 's66_crate_burger_bun',
  beefCrate: 's66_crate_beef',
  cheeseCrate: 's66_crate_cheese',
  pizzaDoughCrate: 's66_crate_pizza_dough',
  tomatoCrate: 's66_crate_tomato',
  pastaCrate: 's66_crate_pasta',
  flourCrate: 's66_crate_flour',
  eggCrate: 's66_crate_egg',
  honeyCrate: 's66_crate_honey',
  chocolateCrate: 's66_crate_chocolate',
  carrotCrate: 's66_crate_carrot'
} as const;

export const STORY66_PLATE_RETURN_ID = STORY66_STATION_IDS.plateReturn;

export interface Story66SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY66_SPAWN_POSES_DEV: readonly Story66SpawnPoseDev[] = [
  { spawnId: 's66_spawn_1', x: -4.2, y: STORY66_FLOOR_TOP_Y_DEV, z: -1.75, yaw: 0 },
  { spawnId: 's66_spawn_2', x: 3.5, y: STORY66_FLOOR_TOP_Y_DEV, z: -1.75, yaw: 0 },
  { spawnId: 's66_spawn_3', x: -4.2, y: STORY66_FLOOR_TOP_Y_DEV, z: 1.75, yaw: Math.PI },
  { spawnId: 's66_spawn_4', x: 3.5, y: STORY66_FLOOR_TOP_Y_DEV, z: 1.75, yaw: Math.PI }
];

export function getStory66SpawnPose(index: number): Story66SpawnPoseDev {
  const seat = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0;
  return STORY66_SPAWN_POSES_DEV[seat % STORY66_SPAWN_POSES_DEV.length];
}

export const STORY66_SOURCE_METADATA = {
  layout: 'development_final_boss_hall_layout',
  dimensionsAndTiming: 'development_values'
} as const;
