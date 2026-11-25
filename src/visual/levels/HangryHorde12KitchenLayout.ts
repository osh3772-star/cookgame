/**
 * Night of the Hangry Horde Story 1-2 — roast kitchen (development recreation candidate).
 *
 * Grounded in Fubuki's wave-25 concept (`handoff/fubuki/hangry-horde-1-2-wave25/README.md` and
 * `hangry-horde-1-2-roast-kitchen.png`): an outer ring (meat/vegetable crates, ovens, serving,
 * plate return, trash) around an inner prep/wash core (chopping boards, sink, coal hearth) behind
 * pass-through counters. The README states the picture conveys roles only — tile layout, equipment
 * counts, dimensions and timings are NOT a measured reproduction, so every value here is DEV.
 *
 * Coal hauling / hearth fuelling from the PS4 play record is not modelled (the hearth is a plain
 * work counter with a decorative glow); Campfire wood/fire/s'mores rules are out of scope.
 */
import type { Recipe } from '../kitchen/kitchen-core';
import { assembly, prepared, processFood } from '../kitchen/kitchen-core';

export const HANGRY_HORDE12_COURSE_ID = 'course_dlc_hangry_horde_1_2_roast';
export const HANGRY_HORDE12_LEVEL_ID = 'horde-1-2';
export const HANGRY_HORDE12_COURSE_TITLE_KO = '배고픈 무리의 밤 1-2 · 로스트 주방';
export const HANGRY_HORDE12_GRID_STEP_DEV = 0.7;
export const HANGRY_HORDE12_STATION_HALF_GRID_DEV = HANGRY_HORDE12_GRID_STEP_DEV / 2;
export const HANGRY_HORDE12_FLOOR_TOP_Y_DEV = 0;

/** Ingredients of the roast: a meat (chicken or beef joint) with potato and carrot, all chopped. */
export const HANGRY_HORDE12_CRATE_INGREDIENTS = ['chicken', 'potato', 'beef', 'carrot'] as const;

export interface HangryHorde12RecipeCandidate extends Recipe {
  readonly status: 'course_local_roast_candidate';
  readonly notes: string;
  readonly sourceRefs: readonly string[];
}

/**
 * Course-local roast recipes (the base/DLC catalogs have no roast). Same shape as base pizza:
 * chopped ingredients assembled on a plate, then the plate is baked in an oven
 * (`bake` accepts `plate` containers) and served on that plate. Registered through the
 * simulation's `extraRecipes` for this course only.
 */
export const HANGRY_HORDE12_RECIPE_CANDIDATES: readonly HangryHorde12RecipeCandidate[] = [
  {
    id: 'horde.roast.chicken_potato_carrot',
    labelKo: '닭고기 로스트 (감자·당근)',
    food: processFood('bake', assembly(prepared('chicken'), prepared('potato'), prepared('carrot'))),
    vessel: 'plate',
    baseScoreCandidate: 80,
    baseScoreConfirmed: null,
    status: 'course_local_roast_candidate',
    notes: 'PS4 play record: chicken or a meat joint roasted with potato and carrot; tray vessel and score unmeasured (plate DEV).',
    sourceRefs: ['wave-25 README', 'PS4 play record']
  },
  {
    id: 'horde.roast.beef_potato_carrot',
    labelKo: '소고기 로스트 (감자·당근)',
    food: processFood('bake', assembly(prepared('beef'), prepared('potato'), prepared('carrot'))),
    vessel: 'plate',
    baseScoreCandidate: 80,
    baseScoreConfirmed: null,
    status: 'course_local_roast_candidate',
    notes: 'Concept crate shows a tied meat joint; beef stands in for the joint (exact meat id unconfirmed).',
    sourceRefs: ['wave-25 README', 'hangry-horde-1-2-roast-kitchen.png']
  }
];

export const HANGRY_HORDE12_RECIPE_IDS = [
  'horde.roast.chicken_potato_carrot',
  'horde.roast.beef_potato_carrot'
] as const;

export const HANGRY_HORDE12_RECIPE_STATUS =
  'roast = bake(chopped meat + chopped potato + chopped carrot) on a plate; course-local extraRecipes, not added to the global catalog' as const;

export const HANGRY_HORDE12_ROUND_DURATION_SECONDS_DEV = 240;

export interface HangryHorde12RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): HangryHorde12RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

/** Outer wall line (stations sit against it) and the chef-centre movement bounds inside it. */
export const HANGRY_HORDE12_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const HANGRY_HORDE12_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const HANGRY_HORDE12_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const HANGRY_HORDE12_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.35,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/**
 * Floor surfaces (visual + walkability). The whole hall is one stone floor; the inner core is a
 * warmer inset of it. Pass-through counter rows are open at both ends, so every lane connects.
 */
export const HANGRY_HORDE12_FLOOR_RECTS_DEV = {
  hall: rect('h12_floor_hall', -6, 6, -3.9, 3.9),
  innerCore: rect('h12_floor_inner_core', -2.45, 2.45, -2.1, 2.1)
} as const;

export const HANGRY_HORDE12_WALKABLE_RECTS_DEV: readonly HangryHorde12RectDev[] = [
  HANGRY_HORDE12_FLOOR_RECTS_DEV.hall
];

/** Inner core counter rows (z) and the prep row between them. */
export const HANGRY_HORDE12_CORE_ROWS_DEV = {
  northPassZ: -1.75,
  southPassZ: 1.75,
  prepZ: 0,
  passXs: [-1.4, -0.7, 0, 0.7, 1.4]
} as const;

export const HANGRY_HORDE12_STATION_IDS = {
  oven1: 'h12_oven_1',
  oven2: 'h12_oven_2',
  northCounterWest: 'h12_counter_north_w',
  northPlate3: 'h12_counter_north_plate_3',
  northCounterEast: 'h12_counter_north_e',
  chickenCrate: 'h12_crate_chicken',
  westCounter: 'h12_counter_west',
  potatoCrate: 'h12_crate_potato',
  beefCrate: 'h12_crate_beef',
  eastCounter: 'h12_counter_east',
  carrotCrate: 'h12_crate_carrot',
  trash: 'h12_trash',
  plate1: 'h12_counter_plate_1',
  plate2: 'h12_counter_plate_2',
  serving: 'h12_serving_hatch',
  plateReturn: 'h12_plate_return',
  board1: 'h12_core_board_1',
  board2: 'h12_core_board_2',
  sink: 'h12_core_sink',
  hearth: 'h12_core_hearth_counter'
} as const;

export const HANGRY_HORDE12_HEARTH_STATION_ID = HANGRY_HORDE12_STATION_IDS.hearth;

export interface HangryHorde12SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Outer-ring lanes, clear of every station and core counter. */
export const HANGRY_HORDE12_SPAWN_POSES_DEV: readonly HangryHorde12SpawnPoseDev[] = [
  { spawnId: 'h12_spawn_1', x: -2.8, y: 0, z: 2.6, yaw: Math.PI },
  { spawnId: 'h12_spawn_2', x: 2.8, y: 0, z: 2.6, yaw: Math.PI },
  { spawnId: 'h12_spawn_3', x: -2.8, y: 0, z: -2.6, yaw: 0 },
  { spawnId: 'h12_spawn_4', x: 2.8, y: 0, z: -2.6, yaw: 0 }
];

export function getHangryHorde12SpawnPose(actorId: string): HangryHorde12SpawnPoseDev {
  const suffix = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  const index = Number.isFinite(suffix)
    ? Math.max(0, Math.floor(suffix) - 1) % HANGRY_HORDE12_SPAWN_POSES_DEV.length
    : 0;
  return HANGRY_HORDE12_SPAWN_POSES_DEV[index];
}

export const HANGRY_HORDE12_SOURCE_METADATA = {
  title: 'Night of the Hangry Horde Story 1-2 roast kitchen concept',
  readme: 'handoff/fubuki/hangry-horde-1-2-wave25/README.md',
  layoutEvidence: 'hangry-horde-1-2-roast-kitchen.png',
  sourceArticle: 'https://coublood.hatenablog.com/entry/2021/02/02/180000',
  officialDlc: 'https://www.team17.com/news/overcooked-2-introducing-night-of-the-hangry-horde',
  roleStatus:
    'outer ring: ingredients, ovens, serving and coal hauling; inner core: prep, washing and feeding the coal hearth (PS4 play record)',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  coalStatus: 'coal hauling / hearth fuel is not modelled; the hearth is a counter with a decorative glow',
  recipeStatus: HANGRY_HORDE12_RECIPE_STATUS
} as const;
