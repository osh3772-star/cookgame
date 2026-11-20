/**
 * Surf 'n' Turf Kevin 1 course data: interactive stations, colliders, walkability (decks, moored
 * platform, dock bridges; the pool is the water hazard) and spawns for the shared Kitchen34
 * controller/scene. Values are DEV (see the layout module).
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getSurfKevin1SpawnPose,
  SURF_KEVIN1_COURSE_ID,
  SURF_KEVIN1_COURSE_TITLE_KO,
  SURF_KEVIN1_CRATE_INGREDIENTS,
  SURF_KEVIN1_FLOOR_RECTS_DEV,
  SURF_KEVIN1_MOVEMENT_BOUNDS_DEV,
  SURF_KEVIN1_POOL_RECT_DEV,
  SURF_KEVIN1_RECIPE_IDS,
  SURF_KEVIN1_ROOM_BOUNDS_DEV,
  SURF_KEVIN1_SOURCE_METADATA,
  SURF_KEVIN1_SPAWN_POSES_DEV,
  SURF_KEVIN1_STATION_HALF_GRID_DEV,
  SURF_KEVIN1_STATION_IDS,
  SURF_KEVIN1_THROW_BOUNDS_DEV,
  SURF_KEVIN1_VIEW_BOUNDS_DEV,
  SURF_KEVIN1_WALKABLE_RECTS_DEV,
  type SurfKevin1SpawnPoseDev
} from './SurfKevin1KitchenLayout';

export * from './SurfKevin1KitchenLayout';

const ROT_NORTH = 0;
const ROT_SOUTH = Math.PI;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'steamer':
    case 'stand_mixer':
      return 0.86;
    case 'serving_station':
      return 0.869;
    case 'sink':
    case 'return_station':
    case 'chopping_board':
      return 0.84;
    case 'trash_bin':
      return 0.82;
    default:
      return 0.8;
  }
}

function station(
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  rotationY: number,
  options: {
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  } = {}
): Kitchen34StationPlacement {
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, workYFor(simKind), z];
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position,
    workPoint,
    rotationY,
    ...(options.defaultCrateIngredientId ? { defaultCrateIngredientId: options.defaultCrateIngredientId } : {}),
    ...(options.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

const IDS = SURF_KEVIN1_STATION_IDS;

/** North deck (z = -3.5, facing the pool): steamers, serving, clean plates, return, flour. */
const NORTH_DECK_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.steamer1, '북쪽 대나무 찜기 1', 'steamer', 'steamer', -2.8, -3.5, ROT_NORTH, {
    initialContainer: { containerId: 'steamer_1', kind: 'bamboo_steamer' }
  }),
  station(IDS.steamer2, '북쪽 대나무 찜기 2', 'steamer', 'steamer', -2.1, -3.5, ROT_NORTH, {
    initialContainer: { containerId: 'steamer_2', kind: 'bamboo_steamer' }
  }),
  station(IDS.serving, '북쪽 배식대', 'serving_station', 'serving', -0.7, -3.5, ROT_NORTH),
  station(IDS.plate1, '북쪽 접시대 1', 'counter', 'counter', 0, -3.5, ROT_NORTH, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '북쪽 접시대 2', 'counter', 'counter', 0.7, -3.5, ROT_NORTH, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.plateReturn, '북쪽 접시 반환대', 'return_station', 'return', 1.4, -3.5, ROT_NORTH),
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', 2.8, -3.5, ROT_NORTH, {
    defaultCrateIngredientId: 'flour'
  })
];

/** South deck (z = 3.5, facing the pool): mixers, trash, carrot / beef / fish crates. */
const SOUTH_DECK_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.mixer1, '남쪽 스탠드 믹서 1', 'stand_mixer', 'stand_mixer', -2.8, 3.5, ROT_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '남쪽 스탠드 믹서 2', 'stand_mixer', 'stand_mixer', -2.1, 3.5, ROT_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.trash, '남쪽 폐기구', 'trash_bin', 'counter', -0.7, 3.5, ROT_SOUTH),
  station(IDS.carrotCrate, '당근 상자', 'ingredient_crate', 'crate', 0.7, 3.5, ROT_SOUTH, {
    defaultCrateIngredientId: 'carrot'
  }),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', 1.4, 3.5, ROT_SOUTH, {
    defaultCrateIngredientId: 'beef'
  }),
  station(IDS.fishCrate, '생선 상자', 'ingredient_crate', 'crate', 2.1, 3.5, ROT_SOUTH, {
    defaultCrateIngredientId: 'fish'
  })
];

/** Central platform row (z = 0): west sink, two opposite transfer lanes, east boards. */
const PLATFORM_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.sink, '발판 싱크대 (서)', 'sink', 'sink', -2.1, 0, ROT_NORTH),
  station(IDS.passNorthbound, '발판 전달대 (북쪽행 벨트 자리)', 'counter', 'counter', -0.7, 0, ROT_NORTH),
  station(IDS.passSouthbound, '발판 전달대 (남쪽행 벨트 자리)', 'counter', 'counter', 0, 0, ROT_SOUTH),
  station(IDS.board1, '발판 도마 1 (동)', 'chopping_board', 'chopping_board', 1.4, 0, ROT_NORTH),
  station(IDS.board2, '발판 도마 2 (동)', 'chopping_board', 'chopping_board', 2.1, 0, ROT_NORTH)
];

export const SURF_KEVIN1_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...NORTH_DECK_STATIONS,
  ...SOUTH_DECK_STATIONS,
  ...PLATFORM_STATIONS
];

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = SURF_KEVIN1_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const SURF_KEVIN1_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  SURF_KEVIN1_STATIONS_DEV.map(stationBox);

const ROOM = SURF_KEVIN1_ROOM_BOUNDS_DEV;
const MOVE = SURF_KEVIN1_MOVEMENT_BOUNDS_DEV;

/** Outer railing only; the pool edges are the water hazard (off floor), not walls. */
export const SURF_KEVIN1_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'sk1_rail_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'sk1_rail_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'sk1_rail_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'sk1_rail_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const SURF_KEVIN1_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...SURF_KEVIN1_STATION_COLLISION_BOXES_DEV,
  ...SURF_KEVIN1_WALL_COLLISION_BOXES_DEV
];

/** Chef centre on a deck, the platform or a dock bridge; anything else in the pool is water. */
export function isSurfKevin1CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    SURF_KEVIN1_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

export function getSurfKevin1CourseSpawnPose(actorId: string): SurfKevin1SpawnPoseDev {
  return getSurfKevin1SpawnPose(actorId);
}

export const SURF_KEVIN1_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'steamer_1',
  'steamer_2',
  'mixing_bowl_1',
  'mixing_bowl_2'
] as const;

export const SURF_KEVIN1_COURSE_METADATA = {
  courseId: SURF_KEVIN1_COURSE_ID,
  titleKo: SURF_KEVIN1_COURSE_TITLE_KO,
  recipeIds: SURF_KEVIN1_RECIPE_IDS,
  crateIngredients: SURF_KEVIN1_CRATE_INGREDIENTS,
  stations: SURF_KEVIN1_STATIONS_DEV,
  collisionBoxesDev: SURF_KEVIN1_COLLISION_BOXES_DEV,
  floorRectsDev: SURF_KEVIN1_FLOOR_RECTS_DEV,
  walkableRectsDev: SURF_KEVIN1_WALKABLE_RECTS_DEV,
  poolRectDev: SURF_KEVIN1_POOL_RECT_DEV,
  movementBoundsDev: SURF_KEVIN1_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: SURF_KEVIN1_THROW_BOUNDS_DEV,
  viewBoundsDev: SURF_KEVIN1_VIEW_BOUNDS_DEV,
  spawnPosesDev: SURF_KEVIN1_SPAWN_POSES_DEV,
  initialContainerIdsDev: SURF_KEVIN1_INITIAL_CONTAINER_IDS_DEV,
  source: SURF_KEVIN1_SOURCE_METADATA
} as const;
