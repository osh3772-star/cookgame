/**
 * Story 5-3 — steamed dumpling kitchen (development recreation candidate).
 *
 * Two workshop zones split by an open drop: the west zone prepares (ingredient crates, chopping
 * boards, stand mixers, trash) and the east zone steams, plates, serves and washes. Two wooden
 * walkways (1.05 wide) cross the drop. No retail capture of this stage was measured, so the zone
 * split, station counts and every coordinate are authored DEV values; recipes are the existing
 * base dumpling / steamed-fish recipes only.
 */

export const STORY53_COURSE_ID = 'course_story_5_3_steam_dumplings';
export const STORY53_LEVEL_ID = 'story-5-3';
export const STORY53_COURSE_TITLE_KO = '스토리 5-3 · 증기 만두 주방';
export const STORY53_GRID_STEP_DEV = 0.7;
export const STORY53_STATION_HALF_GRID_DEV = STORY53_GRID_STEP_DEV / 2;
export const STORY53_FLOOR_TOP_Y_DEV = 0;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const STORY53_RECIPE_IDS = [
  'base.dumpling.beef',
  'base.dumpling.carrot',
  'base.dumpling.shrimp',
  'base.steam.fish'
] as const;
export const STORY53_CRATE_INGREDIENTS = ['flour', 'beef', 'carrot', 'shrimp', 'fish'] as const;
export const STORY53_RECIPE_STATUS =
  'dumpling = flour + chopped beef/carrot/shrimp mixed in a stand mixer, then steamed; steamed fish = chopped fish steamed' as const;

export const STORY53_ROUND_DURATION_SECONDS_DEV = 240;

export interface Story53RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Story53RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const STORY53_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const STORY53_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const STORY53_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const STORY53_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.85,
  maxY: 2.25,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Walkways overlap the zone edges by 0.1 so the walkable union has no seam. */
export const STORY53_FLOOR_RECTS_DEV = {
  westZone: rect('s53_west_zone', -6, -1.05, -3.9, 3.9),
  eastZone: rect('s53_east_zone', 1.05, 6, -3.9, 3.9),
  northWalkway: rect('s53_walkway_north', -1.15, 1.15, -2.8, -1.75),
  southWalkway: rect('s53_walkway_south', -1.15, 1.15, 1.75, 2.8)
} as const;

export const STORY53_WALKABLE_RECTS_DEV: readonly Story53RectDev[] = Object.values(STORY53_FLOOR_RECTS_DEV);

/** The open drop between the zones (visual steam haze; off floor is the abyss hazard). */
export const STORY53_DROP_RECT_DEV = rect('s53_steam_drop', -1.05, 1.05, -3.9, 3.9);

export const STORY53_STATION_IDS = {
  flourCrate: 's53_crate_flour',
  beefCrate: 's53_crate_beef',
  carrotCrate: 's53_crate_carrot',
  shrimpCrate: 's53_crate_shrimp',
  fishCrate: 's53_crate_fish',
  mixer1: 's53_mixer_1',
  mixer2: 's53_mixer_2',
  board1: 's53_board_1',
  board2: 's53_board_2',
  trash: 's53_trash',
  westIsland1: 's53_west_island_counter_1',
  westIsland2: 's53_west_island_counter_2',
  steamer1: 's53_steamer_1',
  steamer2: 's53_steamer_2',
  serving: 's53_serving',
  plate1: 's53_counter_plate_1',
  plate2: 's53_counter_plate_2',
  plate3: 's53_counter_plate_3',
  plateReturn: 's53_plate_return',
  sink: 's53_sink',
  eastIsland1: 's53_east_island_counter_1',
  eastIsland2: 's53_east_island_counter_2'
} as const;

export interface Story53SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per zone, in open floor clear of every station. */
export const STORY53_SPAWN_POSES_DEV: readonly Story53SpawnPoseDev[] = [
  { spawnId: 's53_spawn_1', x: -2.1, y: 0, z: -1.4, yaw: 0 },
  { spawnId: 's53_spawn_2', x: 2.1, y: 0, z: -1.4, yaw: 0 },
  { spawnId: 's53_spawn_3', x: -2.1, y: 0, z: 1.4, yaw: Math.PI },
  { spawnId: 's53_spawn_4', x: 2.1, y: 0, z: 1.4, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getStory53SpawnPose(actorIdOrIndex: string | number): Story53SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % STORY53_SPAWN_POSES_DEV.length
    : 0;
  return STORY53_SPAWN_POSES_DEV[index];
}

export const STORY53_SOURCE_METADATA = {
  title: 'Story 5-3 steamed dumpling kitchen (DEV candidate)',
  zoneStatus: 'west prep/mix zone and east steam/serve/wash zone joined by two walkways; authored, not measured',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: STORY53_RECIPE_STATUS
} as const;
