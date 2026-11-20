/**
 * Surf 'n' Turf Kevin 1 — poolside bonus kitchen (development recreation candidate).
 *
 * Grounded in Fubuki's wave-23 pre-concept (`handoff/fubuki/surf-n-turf-kevin1-wave23/README.md`,
 * `surf-kevin1-moving-platform.png`) and the level description it cites: two decks split north /
 * south by a pool; north deck has 2 steamers, serving, plate return and flour; south deck has
 * 2 mixers, trash and carrot / beef / fish; a central wooden platform carries a west sink, two
 * opposite transfer lanes in the middle and two chopping boards on the east. This is a separate
 * bonus level, not base Kevin 1 and not one of the 12 Surf stories.
 *
 * Platform motion: the original platform is steerable between the decks, but its travel distance,
 * timing and control were never measured. This DEV candidate keeps the platform moored mid-pool and
 * joins it to both decks with four fixed, wide (1.05) wooden dock bridges, so 1–4 chefs can always
 * reach every station; the two "belts" are pass-through counters. All geometry is DEV.
 */

export const SURF_KEVIN1_COURSE_ID = 'course_surf_kevin_1_pool_platform';
export const SURF_KEVIN1_LEVEL_ID = 'surf-kevin-1';
export const SURF_KEVIN1_COURSE_TITLE_KO = "Surf 'n' Turf Kevin 1 · 수영장 가운데 발판 주방";
export const SURF_KEVIN1_GRID_STEP_DEV = 0.7;
export const SURF_KEVIN1_STATION_HALF_GRID_DEV = SURF_KEVIN1_GRID_STEP_DEV / 2;
export const SURF_KEVIN1_DECK_TOP_Y_DEV = 0;
/** Pool water surface (visual only; stepping off a deck is the water hazard). */
export const SURF_KEVIN1_WATER_Y_DEV = -0.22;

/**
 * Existing base recipes only (all cookable with these stations): dumplings = flour + chopped
 * beef/carrot mixed in a stand mixer, then steamed; steamed fish = chopped fish steamed.
 */
export const SURF_KEVIN1_RECIPE_IDS = ['base.dumpling.beef', 'base.dumpling.carrot', 'base.steam.fish'] as const;
export const SURF_KEVIN1_CRATE_INGREDIENTS = ['flour', 'carrot', 'beef', 'fish'] as const;
export const SURF_KEVIN1_RECIPE_STATUS =
  'level description lists steamers + mixers with flour, carrot, beef and fish; base dumpling/steamed-fish recipes are the DEV order set' as const;

export const SURF_KEVIN1_ROUND_DURATION_SECONDS_DEV = 240;

export interface SurfKevin1RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): SurfKevin1RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const SURF_KEVIN1_ROOM_BOUNDS_DEV = { minX: -4.6, maxX: 4.6, minZ: -4.6, maxZ: 4.6 } as const;
export const SURF_KEVIN1_MOVEMENT_BOUNDS_DEV = { minX: -4.2, maxX: 4.2, minZ: -4.2, maxZ: 4.2 } as const;
export const SURF_KEVIN1_THROW_BOUNDS_DEV = { minX: -3.9, maxX: 3.9, minZ: -3.9, maxZ: 3.9 } as const;
export const SURF_KEVIN1_VIEW_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minY: -1.2,
  maxY: 3,
  minZ: -5.6,
  maxZ: 5.6
} as const;

/** Bridges overlap the deck / platform edges by 0.1 so the walkable union has no seam. */
export const SURF_KEVIN1_FLOOR_RECTS_DEV = {
  northDeck: rect('sk1_north_deck', -4.2, 4.2, -4.2, -2.1),
  southDeck: rect('sk1_south_deck', -4.2, 4.2, 2.1, 4.2),
  platform: rect('sk1_center_platform', -3.5, 3.5, -1.4, 1.4),
  bridgeNorthWest: rect('sk1_bridge_nw', -3.5, -2.45, -2.2, -1.3),
  bridgeNorthEast: rect('sk1_bridge_ne', 2.45, 3.5, -2.2, -1.3),
  bridgeSouthWest: rect('sk1_bridge_sw', -3.5, -2.45, 1.3, 2.2),
  bridgeSouthEast: rect('sk1_bridge_se', 2.45, 3.5, 1.3, 2.2)
} as const;

export const SURF_KEVIN1_WALKABLE_RECTS_DEV: readonly SurfKevin1RectDev[] = Object.values(SURF_KEVIN1_FLOOR_RECTS_DEV);

export const SURF_KEVIN1_POOL_RECT_DEV = rect('sk1_pool', -4.2, 4.2, -2.1, 2.1);

export const SURF_KEVIN1_STATION_IDS = {
  steamer1: 'sk1_steamer_1',
  steamer2: 'sk1_steamer_2',
  serving: 'sk1_serving',
  plate1: 'sk1_counter_plate_1',
  plate2: 'sk1_counter_plate_2',
  plateReturn: 'sk1_plate_return',
  flourCrate: 'sk1_crate_flour',
  mixer1: 'sk1_mixer_1',
  mixer2: 'sk1_mixer_2',
  trash: 'sk1_trash',
  carrotCrate: 'sk1_crate_carrot',
  beefCrate: 'sk1_crate_beef',
  fishCrate: 'sk1_crate_fish',
  sink: 'sk1_platform_sink',
  passNorthbound: 'sk1_platform_pass_north',
  passSouthbound: 'sk1_platform_pass_south',
  board1: 'sk1_platform_board_1',
  board2: 'sk1_platform_board_2'
} as const;

export interface SurfKevin1SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two chefs per deck lane, clear of stations and well inside the deck. */
export const SURF_KEVIN1_SPAWN_POSES_DEV: readonly SurfKevin1SpawnPoseDev[] = [
  { spawnId: 'sk1_spawn_1', x: -1.4, y: 0, z: -2.65, yaw: 0 },
  { spawnId: 'sk1_spawn_2', x: 2.1, y: 0, z: 2.65, yaw: Math.PI },
  { spawnId: 'sk1_spawn_3', x: -1.4, y: 0, z: 2.65, yaw: Math.PI },
  { spawnId: 'sk1_spawn_4', x: 2.1, y: 0, z: -2.65, yaw: 0 }
];

export function getSurfKevin1SpawnPose(actorId: string): SurfKevin1SpawnPoseDev {
  const suffix = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  const index = Number.isFinite(suffix)
    ? Math.max(0, Math.floor(suffix) - 1) % SURF_KEVIN1_SPAWN_POSES_DEV.length
    : 0;
  return SURF_KEVIN1_SPAWN_POSES_DEV[index];
}

export const SURF_KEVIN1_SOURCE_METADATA = {
  title: "Surf 'n' Turf Kevin 1 pool platform concept",
  readme: 'handoff/fubuki/surf-n-turf-kevin1-wave23/README.md',
  layoutEvidence: 'surf-kevin1-moving-platform.png',
  levelDescription: 'https://overcooked.fandom.com/wiki/Kevin_1_%28Surf_%27n%27_Turf%29',
  officialDlc: 'https://store.steampowered.com/app/909720/Overcooked_2__Surf_n_Turf/',
  platformStatus:
    'steerable platform travel/timing unmeasured; DEV keeps it moored with four fixed dock bridges (no motion runtime)',
  beltStatus: 'two opposite transfer belts are modelled as pass-through counters (belt speed unmeasured)',
  geometryStatus: 'all coordinates and dimensions are authored DEV values, not measurements',
  recipeStatus: SURF_KEVIN1_RECIPE_STATUS
} as const;
