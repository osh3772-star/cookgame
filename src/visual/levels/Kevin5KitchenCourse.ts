/**
 * Kevin 5 Road Kitchen course data: stations, static colliders, bounds, and spawn poses
 * conforming to the shared Kitchen34StationPlacement & StaticBoxXZ contract.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getKevin5SpawnPose,
  KEVIN5_COURSE_ID,
  KEVIN5_COURSE_TITLE_KO,
  KEVIN5_CRATE_INGREDIENTS,
  KEVIN5_FLOOR_RECTS_DEV,
  KEVIN5_LEVEL_ID,
  KEVIN5_MOVEMENT_BOUNDS_DEV,
  KEVIN5_RECIPE_IDS,
  KEVIN5_ROOM_BOUNDS_DEV,
  KEVIN5_ROUND_DURATION_SECONDS_DEV,
  KEVIN5_SOURCE_METADATA,
  KEVIN5_SPAWN_POSES_DEV,
  KEVIN5_STATION_HALF_GRID_DEV,
  KEVIN5_STATION_IDS,
  KEVIN5_THROW_BOUNDS_DEV,
  KEVIN5_VIEW_BOUNDS_DEV,
  KEVIN5_WALKABLE_RECTS_DEV
} from './Kevin5KitchenLayout';

export * from './Kevin5KitchenLayout';

const ROT_EAST = Math.PI / 2;
const ROT_WEST = -Math.PI / 2;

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

const IDS = KEVIN5_STATION_IDS;

/** West wall row flush with minX = -6.3 (center x = -5.95, facing East): plates, serving, return, trash. */
const WEST_WALL_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.westPlate1, '서쪽 접시대 1', 'counter', 'counter', -5.95, -2.1, ROT_EAST, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.westPlate2, '서쪽 접시대 2', 'counter', 'counter', -5.95, -1.4, ROT_EAST, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.westServing, '서쪽 배식창', 'serving_station', 'serving', -5.95, 0, ROT_EAST),
  station(IDS.westPlateReturn, '서쪽 접시 반환대', 'return_station', 'return', -5.95, 0.7, ROT_EAST),
  station(IDS.westTrash, '서쪽 폐기구', 'trash_bin', 'counter', -5.95, 2.1, ROT_EAST)
];

/** West sidewalk steamer & prep island (x in {-3.5, -2.8}, z in {0, 0.7, 1.4}). */
const WEST_ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -3.5, 0, ROT_WEST, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.board1, '서쪽 도마 1', 'chopping_board', 'chopping_board', -3.5, 0.7, ROT_WEST),
  station(IDS.board2, '서쪽 도마 2', 'chopping_board', 'chopping_board', -3.5, 1.4, ROT_WEST),
  station(IDS.steamer1, '대나무 찜기 1', 'steamer', 'steamer', -2.8, 0, ROT_EAST, {
    initialContainer: { containerId: 'steamer_1', kind: 'bamboo_steamer' }
  }),
  station(IDS.steamer2, '대나무 찜기 2', 'steamer', 'steamer', -2.8, 0.7, ROT_EAST, {
    initialContainer: { containerId: 'steamer_2', kind: 'bamboo_steamer' }
  }),
  station(IDS.westIslandCounter, '서쪽 작업대', 'counter', 'counter', -2.8, 1.4, ROT_EAST)
];

/** East sidewalk mixer & ingredient island (x in {2.8, 3.5}, z in {-2.1, -1.4, -0.7, 0}). */
const EAST_ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', 2.8, -2.1, ROT_WEST, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 2.8, -1.4, ROT_WEST, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.eastIslandCounter1, '동쪽 작업대 1', 'counter', 'counter', 2.8, -0.7, ROT_WEST),
  station(IDS.eastIslandCounter2, '동쪽 작업대 2', 'counter', 'counter', 2.8, 0, ROT_WEST),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', 3.5, -2.1, ROT_EAST, {
    defaultCrateIngredientId: 'beef'
  }),
  station(IDS.fishCrate, '생선 상자', 'ingredient_crate', 'crate', 3.5, -1.4, ROT_EAST, {
    defaultCrateIngredientId: 'fish'
  }),
  station(IDS.shrimpCrate, '새우 상자', 'ingredient_crate', 'crate', 3.5, -0.7, ROT_EAST, {
    defaultCrateIngredientId: 'shrimp'
  }),
  station(IDS.carrotCrate, '당근 상자', 'ingredient_crate', 'crate', 3.5, 0, ROT_EAST, {
    defaultCrateIngredientId: 'carrot'
  })
];

/** East wall row flush with maxX = 6.3 (center x = 5.95, facing West): sink & third clean plate spot. */
const EAST_WALL_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.eastSink, '동쪽 싱크대', 'sink', 'sink', 5.95, -2.1, ROT_WEST),
  station(IDS.eastPlate3, '동쪽 접시대 3', 'counter', 'counter', 5.95, 2.1, ROT_WEST, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  })
];

export const KEVIN5_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = [
  ...WEST_WALL_STATIONS,
  ...WEST_ISLAND_STATIONS,
  ...EAST_ISLAND_STATIONS,
  ...EAST_WALL_STATIONS
];

export const KEVIN5_STATIONS_DEV = KEVIN5_STATION_PLACEMENTS;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = KEVIN5_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const KEVIN5_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  KEVIN5_STATION_PLACEMENTS.map(stationBox);

const ROOM = KEVIN5_ROOM_BOUNDS_DEV;
const MOVE = KEVIN5_MOVEMENT_BOUNDS_DEV;

export const KEVIN5_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'kv5_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'kv5_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'kv5_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'kv5_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const KEVIN5_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = [
  ...KEVIN5_STATION_COLLISION_BOXES_DEV,
  ...KEVIN5_WALL_COLLISION_BOXES_DEV
];

export function isKevin5CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    KEVIN5_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

export const KEVIN5_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'steamer_1',
  'steamer_2',
  'mixing_bowl_1',
  'mixing_bowl_2'
] as const;

export const KEVIN5_COURSE_METADATA = {
  courseId: KEVIN5_COURSE_ID,
  levelId: KEVIN5_LEVEL_ID,
  titleKo: KEVIN5_COURSE_TITLE_KO,
  roundDurationSecondsDev: KEVIN5_ROUND_DURATION_SECONDS_DEV,
  recipeIds: KEVIN5_RECIPE_IDS,
  crateIngredients: KEVIN5_CRATE_INGREDIENTS,
  stations: KEVIN5_STATION_PLACEMENTS,
  staticCollidersDev: KEVIN5_STATIC_COLLIDERS_DEV,
  floorRectsDev: KEVIN5_FLOOR_RECTS_DEV,
  walkableRectsDev: KEVIN5_WALKABLE_RECTS_DEV,
  movementBoundsDev: KEVIN5_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: KEVIN5_THROW_BOUNDS_DEV,
  viewBoundsDev: KEVIN5_VIEW_BOUNDS_DEV,
  spawnPosesDev: KEVIN5_SPAWN_POSES_DEV,
  getSpawnPose: getKevin5SpawnPose,
  initialContainerIdsDev: KEVIN5_INITIAL_CONTAINER_IDS_DEV,
  source: KEVIN5_SOURCE_METADATA
} as const;
