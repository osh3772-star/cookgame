/**
 * Kevin 5 — Road Kitchen layout constants and walkable geometry (DEV candidate).
 *
 * Grounded in `handoff/fubuki/케빈5_도로주방_배경_이미지에셋_19장_v01/00_레퍼런스와_사용법.md`
 * and `00-stage-clean-plate.png`:
 * - West & East purple-tiled restaurant halves + stone sidewalks
 * - Wide central asphalt crosswalk road connecting both halves (fully walkable, >= 1.75u lanes)
 * - West sidewalk steamer/prep island + west serving/plate/return/trash pass
 * - East sidewalk mixer/ingredient island + east sink & plate counter
 */

export const KEVIN5_COURSE_ID = 'course_kevin_5_road_kitchen';
export const KEVIN5_LEVEL_ID = 'kevin-5';
export const KEVIN5_COURSE_TITLE_KO = 'Kevin 5 · 도로주방';

export const KEVIN5_GRID_STEP_DEV = 0.7;
export const KEVIN5_STATION_HALF_GRID_DEV = KEVIN5_GRID_STEP_DEV / 2;
export const KEVIN5_FLOOR_TOP_Y_DEV = 0;

export const KEVIN5_RECIPE_IDS = [
  'base.dumpling.beef',
  'base.dumpling.carrot',
  'base.dumpling.shrimp',
  'base.steam.fish'
] as const;

export const KEVIN5_CRATE_INGREDIENTS = ['flour', 'beef', 'carrot', 'shrimp', 'fish'] as const;
export const KEVIN5_ROUND_DURATION_SECONDS_DEV = 240;

export interface Kevin5RectDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function rect(id: string, minX: number, maxX: number, minZ: number, maxZ: number): Kevin5RectDev {
  return { id, minX, maxX, minZ, maxZ };
}

export const KEVIN5_ROOM_BOUNDS_DEV = { minX: -7.0, maxX: 7.0, minZ: -4.9, maxZ: 4.9 } as const;
export const KEVIN5_MOVEMENT_BOUNDS_DEV = { minX: -6.3, maxX: 6.3, minZ: -4.2, maxZ: 4.2 } as const;
export const KEVIN5_THROW_BOUNDS_DEV = { minX: -6.0, maxX: 6.0, minZ: -3.9, maxZ: 3.9 } as const;
export const KEVIN5_VIEW_BOUNDS_DEV = {
  minX: -7.25,
  maxX: 7.25,
  minY: -0.35,
  maxY: 2.25,
  minZ: -5.1,
  maxZ: 5.0
} as const;

export const KEVIN5_FLOOR_RECTS_DEV = {
  westRestaurant: rect('kv5_west_restaurant', -6.3, -4.55, -4.2, 4.2),
  westSidewalk: rect('kv5_west_sidewalk', -4.55, -2.1, -4.2, 4.2),
  roadway: rect('kv5_central_roadway', -2.1, 2.1, -4.2, 4.2),
  eastSidewalk: rect('kv5_east_sidewalk', 2.1, 4.55, -4.2, 4.2),
  eastRestaurant: rect('kv5_east_restaurant', 4.55, 6.3, -4.2, 4.2)
} as const;

export const KEVIN5_WALKABLE_RECTS_DEV: readonly Kevin5RectDev[] = [
  rect('kv5_walkable_arena', -6.3, 6.3, -4.2, 4.2)
];

export const KEVIN5_ROAD_MARKINGS_DEV = {
  centerlineX: 0,
  centerlineMinZ: -4.6,
  centerlineMaxZ: 0.7,
  centerlineDashLength: 0.9,
  centerlineDashGap: 0.6,
  curbX: 1.96,
  curbInnerOffset: 0.12,
  crosswalkMinZ: 1.35,
  crosswalkMaxZ: 2.75,
  crosswalkWidthX: 3.1,
  stripeCount: 6,
  stripeWidthX: 0.24
} as const;

export const KEVIN5_STATION_IDS = {
  westPlate1: 'kv5_west_plate_1',
  westPlate2: 'kv5_west_plate_2',
  westServing: 'kv5_west_serving',
  westPlateReturn: 'kv5_west_plate_return',
  westTrash: 'kv5_west_trash',
  flourCrate: 'kv5_crate_flour',
  board1: 'kv5_board_1',
  board2: 'kv5_board_2',
  steamer1: 'kv5_steamer_1',
  steamer2: 'kv5_steamer_2',
  westIslandCounter: 'kv5_west_island_counter',
  mixer1: 'kv5_mixer_1',
  mixer2: 'kv5_mixer_2',
  eastIslandCounter1: 'kv5_east_island_counter_1',
  eastIslandCounter2: 'kv5_east_island_counter_2',
  beefCrate: 'kv5_crate_beef',
  fishCrate: 'kv5_crate_fish',
  shrimpCrate: 'kv5_crate_shrimp',
  carrotCrate: 'kv5_crate_carrot',
  eastSink: 'kv5_east_sink',
  eastPlate3: 'kv5_east_plate_3'
} as const;

export interface Kevin5SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** 4 spawn poses centered in wide >= 1.75u lanes & roadway, clear of all colliders. */
export const KEVIN5_SPAWN_POSES_DEV: readonly Kevin5SpawnPoseDev[] = [
  { spawnId: 'kv5_spawn_1', x: -4.725, y: 0, z: -0.7, yaw: Math.PI / 2 },
  { spawnId: 'kv5_spawn_2', x: 4.725, y: 0, z: -0.7, yaw: -Math.PI / 2 },
  { spawnId: 'kv5_spawn_3', x: -1.4, y: 0, z: -1.4, yaw: 0 },
  { spawnId: 'kv5_spawn_4', x: 1.4, y: 0, z: 1.4, yaw: Math.PI }
];

export function getKevin5SpawnPose(indexOrActorId: number | string = 0): Kevin5SpawnPoseDev {
  const numeric =
    typeof indexOrActorId === 'number'
      ? indexOrActorId
      : Number(/(\d+)$/.exec(indexOrActorId)?.[1] ?? 1) - 1;
  const safeIndex = Number.isFinite(numeric)
    ? ((Math.floor(numeric) % KEVIN5_SPAWN_POSES_DEV.length) + KEVIN5_SPAWN_POSES_DEV.length) %
      KEVIN5_SPAWN_POSES_DEV.length
    : 0;
  return KEVIN5_SPAWN_POSES_DEV[safeIndex];
}

export const KEVIN5_SOURCE_METADATA = {
  title: 'Kevin 5 road kitchen concept',
  readme: 'handoff/fubuki/케빈5_도로주방_배경_이미지에셋_19장_v01/00_레퍼런스와_사용법.md',
  layoutEvidence: '00-stage-clean-plate.png',
  geometryStatus: 'authored DEV grid coordinates (>= 1.75u lanes, zero station-vs-decor overlap)'
} as const;
