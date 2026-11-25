/**
 * Story 5-5 — pasta & sushi kitchen (development recreation candidate).
 *
 * Two raised World 5 swamp decks split by open water: the west deck prepares and boils (eight
 * ingredient crates, two pot hobs for pasta / rice, chopping boards, trash) and the east deck
 * pan-fries, plates, serves and washes (two pan hobs, serving, clean plates, plate return, sink).
 * Two wide wooden bridges (1.05) cross the water. No retail capture of this stage was measured,
 * so the deck split, station counts and every coordinate are authored DEV values; recipes are
 * existing base pasta / sushi recipes only.
 */

export const STORY55_COURSE_ID = 'course_story_5_5_pasta_sushi';
export const STORY55_LEVEL_ID = 'story-5-5';
export const STORY55_COURSE_TITLE_KO = '스토리 5-5 · 파스타 & 초밥 주방';
export const STORY55_GRID_STEP_DEV = 0.7;
export const STORY55_STATION_HALF_GRID_DEV = STORY55_GRID_STEP_DEV / 2;
export const STORY55_FLOOR_TOP_Y_DEV = 0;
/** Swamp water surface (visual only; stepping off a deck or bridge is the water hazard). */
export const STORY55_WATER_Y_DEV = -0.28;

/** Existing base recipes only (`kitchen-core.ts` buildBaseCatalog). */
export const STORY55_RECIPE_IDS = [
  'base.pasta.tomato',
  'base.pasta.beef',
  'base.pasta.seafood',
  'base.sushi.fish',
  'base.sushi.mixed'
] as const;
export const STORY55_CRATE_INGREDIENTS = [
  'pasta',
  'tomato',
  'beef',
  'fish',
  'shrimp',
  'rice',
  'nori',
  'cucumber'
] as const;
export const STORY55_RECIPE_STATUS =
  'pasta = boiled pasta + pan-fried chopped tomato / beef / (fish + shrimp); sushi = boiled rice + nori + chopped fish (+ cucumber)' as const;

export const STORY55_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY55_OFF_FLOOR_HAZARD = 'water' as const;

export interface Story55RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Story55RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const STORY55_ROOM_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const STORY55_MOVEMENT_BOUNDS_DEV = { minX: -6, maxX: 6, minZ: -3.9, maxZ: 3.9 } as const;
export const STORY55_THROW_BOUNDS_DEV = { minX: -5.7, maxX: 5.7, minZ: -3.6, maxZ: 3.6 } as const;
export const STORY55_VIEW_BOUNDS_DEV = {
  minX: -6.45,
  maxX: 6.45,
  minY: -0.35,
  maxY: 2.25,
  minZ: -4.45,
  maxZ: 4.35
} as const;

/** Bridges overlap the deck edges by 0.1 so the walkable union has no seam. */
export const STORY55_FLOOR_RECTS_DEV = {
  westDeck: rect('s55_west_deck', -6, -1.05, -3.9, 3.9),
  eastDeck: rect('s55_east_deck', 1.05, 6, -3.9, 3.9),
  northBridge: rect('s55_bridge_north', -1.15, 1.15, -2.8, -1.75),
  southBridge: rect('s55_bridge_south', -1.15, 1.15, 1.75, 2.8)
} as const;

export const STORY55_WALKABLE_RECTS_DEV: readonly Story55RectDev[] = Object.values(STORY55_FLOOR_RECTS_DEV);

/** Open swamp water between the decks (water hazard; visual surface). */
export const STORY55_WATER_RECT_DEV = rect('s55_swamp_water', -1.05, 1.05, -3.9, 3.9);

export const STORY55_STATION_IDS = {
  pastaCrate: 's55_crate_pasta',
  riceCrate: 's55_crate_rice',
  noriCrate: 's55_crate_nori',
  tomatoCrate: 's55_crate_tomato',
  beefCrate: 's55_crate_beef',
  cucumberCrate: 's55_crate_cucumber',
  fishCrate: 's55_crate_fish',
  shrimpCrate: 's55_crate_shrimp',
  potHob1: 's55_pot_hob_1',
  potHob2: 's55_pot_hob_2',
  board1: 's55_board_1',
  board2: 's55_board_2',
  trash: 's55_trash',
  westIsland1: 's55_west_island_counter_1',
  westIsland2: 's55_west_island_counter_2',
  panHob1: 's55_pan_hob_1',
  panHob2: 's55_pan_hob_2',
  serving: 's55_serving',
  plate1: 's55_counter_plate_1',
  plate2: 's55_counter_plate_2',
  plate3: 's55_counter_plate_3',
  plateReturn: 's55_plate_return',
  sink: 's55_sink',
  eastIsland1: 's55_east_island_counter_1',
  eastIsland2: 's55_east_island_counter_2'
} as const;

export interface Story55SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per deck, in open floor clear of every station. */
export const STORY55_SPAWN_POSES_DEV: readonly Story55SpawnPoseDev[] = [
  { spawnId: 's55_spawn_1', x: -2.1, y: 0, z: -1.4, yaw: 0 },
  { spawnId: 's55_spawn_2', x: 2.1, y: 0, z: -1.4, yaw: 0 },
  { spawnId: 's55_spawn_3', x: -2.1, y: 0, z: 1.4, yaw: Math.PI },
  { spawnId: 's55_spawn_4', x: 2.1, y: 0, z: 1.4, yaw: Math.PI }
];

/** Spawn by actor id (`chef_1`…`chef_4`, trailing number) or by 0-based seat index. */
export function getStory55SpawnPose(actorIdOrIndex: string | number): Story55SpawnPoseDev {
  const raw =
    typeof actorIdOrIndex === 'number'
      ? actorIdOrIndex
      : Number(/(\d+)$/.exec(actorIdOrIndex)?.[1] ?? 1) - 1;
  const index = Number.isFinite(raw)
    ? Math.max(0, Math.floor(raw)) % STORY55_SPAWN_POSES_DEV.length
    : 0;
  return STORY55_SPAWN_POSES_DEV[index];
}

export const STORY55_SOURCE_METADATA = {
  title: 'Story 5-5 pasta & sushi kitchen (DEV candidate)',
  deckStatus: 'west prep/boil deck and east pan/serve/wash deck joined by two bridges over water; authored, not measured',
  geometryStatus: 'all coordinates, counts and dimensions are authored DEV values, not measurements',
  recipeStatus: STORY55_RECIPE_STATUS
} as const;
