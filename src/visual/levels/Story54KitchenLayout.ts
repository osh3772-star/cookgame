/**
 * Story 5-4 — pancake kitchen (development recreation candidate).
 *
 * Evidence: Wave 11 cites PS4 5-4 order cards for plain and chocolate pancakes (flour / egg /
 * chocolate, stand mixers and frying pans). The kitchen is authored as two warm islands — a north
 * batter island (crates, mixers, chocolate boards, trash) and a south pan / service island (three
 * pan hobs, serving, plate return, sink, clean plates) — divided by a central pass-through counter
 * row that is open at both ends. Island floors are one connected surface (no drop), so there is no
 * fall hazard. Every coordinate and count is an authored DEV value, not a measurement.
 */

export const STORY54_COURSE_ID = 'course_story_5_4_pancake_kitchen';
export const STORY54_LEVEL_ID = 'story-5-4';
export const STORY54_COURSE_TITLE_KO = '스토리 5-4 · 팬케이크 주방';
export const STORY54_GRID_STEP_DEV = 0.7;
export const STORY54_STATION_HALF_GRID_DEV = STORY54_GRID_STEP_DEV / 2;
export const STORY54_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const STORY54_RECIPE_IDS = ['base.pancake.plain', 'base.pancake.chocolate'] as const;
export const STORY54_CRATE_INGREDIENTS = ['flour', 'egg', 'chocolate'] as const;
export const STORY54_RECIPE_STATUS =
  'pancake = flour + egg (+ chopped chocolate) mixed in a stand mixer, then cooked in a pan on a hob' as const;

export const STORY54_ROUND_DURATION_SECONDS_DEV = 240;

export interface Story54RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Story54RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const STORY54_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const STORY54_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const STORY54_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const STORY54_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.25,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Visual surfaces: two island plates and the seam under the pass-through counter row. */
export const STORY54_FLOOR_RECTS_DEV = {
  northIsland: rect('s54_north_island', -6, 6, -3.9, 0),
  southIsland: rect('s54_south_island', -6, 6, 0, 3.9),
  passSeam: rect('s54_pass_seam', -2.45, 2.45, -0.35, 0.35)
} as const;

/** Walkability: the whole hall is one connected floor (pass row open at both ends). */
export const STORY54_WALKABLE_RECTS_DEV: readonly Story54RectDev[] = [rect('s54_hall', -6, 6, -3.9, 3.9)];

/** Central pass-through counter row. */
export const STORY54_PASS_ROW_DEV = {
  z: 0,
  xs: [-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1]
} as const;

export const STORY54_STATION_IDS = {
  flourCrate: 's54_crate_flour',
  eggCrate: 's54_crate_egg',
  chocolateCrate: 's54_crate_chocolate',
  mixer1: 's54_mixer_1',
  mixer2: 's54_mixer_2',
  board1: 's54_board_1',
  board2: 's54_board_2',
  trash: 's54_trash',
  panHob1: 's54_pan_hob_1',
  panHob2: 's54_pan_hob_2',
  panHob3: 's54_pan_hob_3',
  serving: 's54_serving',
  plateReturn: 's54_plate_return',
  sink: 's54_sink',
  plate1: 's54_counter_plate_1',
  plate2: 's54_counter_plate_2',
  plate3: 's54_counter_plate_3'
} as const;

export interface Story54SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per island, in open floor clear of every station. */
export const STORY54_SPAWN_POSES_DEV: readonly Story54SpawnPoseDev[] = [
  { spawnId: 's54_spawn_1', x: -1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 's54_spawn_2', x: 1.4, y: 0, z: 1.75, yaw: Math.PI },
  { spawnId: 's54_spawn_3', x: 1.4, y: 0, z: -1.75, yaw: 0 },
  { spawnId: 's54_spawn_4', x: -1.4, y: 0, z: 1.75, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getStory54SpawnPose(actorIdOrIndex: string | number): Story54SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % STORY54_SPAWN_POSES_DEV.length
    : 0;
  return STORY54_SPAWN_POSES_DEV[index];
}

export const STORY54_SOURCE_METADATA = {
  title: 'Story 5-4 pancake kitchen (DEV candidate)',
  evidence: 'Wave 11: PS4 5-4 order cards show plain and chocolate pancakes (flour, egg, chocolate; mixers and pans)',
  layoutStatus: 'two-island arrangement, station counts and positions are authored DEV values, not measured',
  recipeStatus: STORY54_RECIPE_STATUS
} as const;
