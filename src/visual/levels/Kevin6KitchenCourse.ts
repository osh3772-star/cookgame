import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getKevin6SpawnPose,
  KEVIN6_COURSE_ID,
  KEVIN6_COURSE_TITLE_KO,
  KEVIN6_CRATE_INGREDIENTS,
  KEVIN6_FLOOR_RECTS_DEV,
  KEVIN6_FLOOR_TOP_Y_DEV,
  KEVIN6_MOVEMENT_BOUNDS_DEV,
  KEVIN6_RECIPE_IDS,
  KEVIN6_ROOM_BOUNDS_DEV,
  KEVIN6_ROUND_DURATION_SECONDS_DEV,
  KEVIN6_SOURCE_METADATA,
  KEVIN6_SPAWN_POSES_DEV,
  KEVIN6_STATION_HALF_GRID_DEV,
  KEVIN6_STATION_IDS,
  KEVIN6_THROW_BOUNDS_DEV,
  KEVIN6_VIEW_BOUNDS_DEV,
  KEVIN6_WALKABLE_RECTS_DEV,
  type Kevin6SpawnPoseDev
} from './Kevin6KitchenLayout';

export * from './Kevin6KitchenLayout';

const FACE_NORTH = 0;
const FACE_SOUTH = Math.PI;
const FACE_EAST = -Math.PI / 2;

function workHeight(kind: Kitchen34StationPlacement['simKind']): number {
  switch (kind) {
    case 'oven': case 'trash_bin': return 0.82;
    case 'chopping_board': case 'return_station': case 'sink': return 0.84;
    case 'stand_mixer': case 'steamer': return 0.86;
    case 'serving_station': return 0.869;
    default: return 0.8;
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
  options: Pick<Kitchen34StationPlacement, 'initialContainer' | 'defaultCrateIngredientId'> = {}
): Kitchen34StationPlacement {
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position: [x, KEVIN6_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = KEVIN6_STATION_IDS;

/**
 * The ovens and steamers start with receiving vessels. Pouring finished mix into them
 * uses the shared bake and steam interactions.
 */
export const KEVIN6_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  // North bank with separate oven and steamer stations.
  station(IDS.oven1, '오븐 1', 'oven', 'oven', -3.5, -3.9, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_3', kind: 'mixing_bowl' }
  }),
  station(IDS.oven2, '오븐 2', 'oven', 'oven', -2.1, -3.9, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_4', kind: 'mixing_bowl' }
  }),
  station(IDS.plate1, '접시 작업대 1', 'counter', 'counter', -0.7, -3.9, FACE_NORTH, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '접시 작업대 2', 'counter', 'counter', 0.7, -3.9, FACE_NORTH, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.steamer1, '찜기 1', 'steamer', 'steamer', 1.4, -3.9, FACE_NORTH, {
    initialContainer: { containerId: 'steamer_1', kind: 'bamboo_steamer' }
  }),
  station(IDS.steamer2, '찜기 2', 'steamer', 'steamer', 2.8, -3.9, FACE_NORTH, {
    initialContainer: { containerId: 'steamer_2', kind: 'bamboo_steamer' }
  }),

  // Two-sided prep island, with an open aisle at each end.
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', -1.05, 0, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -0.35, 0, FACE_SOUTH),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', 0.35, 0, FACE_NORTH),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 1.05, 0, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),

  // South supply bank.
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -3.85, 3.9, FACE_SOUTH, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.eggCrate, '달걀 상자', 'ingredient_crate', 'crate', -3.15, 3.9, FACE_SOUTH, {
    defaultCrateIngredientId: 'egg'
  }),
  station(IDS.honeyCrate, '꿀 상자', 'ingredient_crate', 'crate', -1.4, 3.9, FACE_SOUTH, {
    defaultCrateIngredientId: 'honey'
  }),
  station(IDS.carrotCrate, '당근 상자', 'ingredient_crate', 'crate', -0.7, 3.9, FACE_SOUTH, {
    defaultCrateIngredientId: 'carrot'
  }),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', 1.4, 3.9, FACE_SOUTH, {
    defaultCrateIngredientId: 'beef'
  }),
  station(IDS.shrimpCrate, '새우 상자', 'ingredient_crate', 'crate', 2.1, 3.9, FACE_SOUTH, {
    defaultCrateIngredientId: 'shrimp'
  }),

  // East service and wash lane.
  station(IDS.serving, '배식대', 'serving_station', 'serving', 5.3, -2.45, FACE_EAST),
  station(IDS.plate3, '접시 작업대 3', 'counter', 'counter', 5.3, -1.4, FACE_EAST, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 5.3, 0, FACE_EAST),
  station(IDS.sink, '싱크대', 'sink', 'sink', 5.3, 1.05, FACE_EAST),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.3, 2.45, FACE_EAST),
];

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = KEVIN6_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const KEVIN6_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  KEVIN6_STATIONS_DEV.map(stationBox);

const ROOM = KEVIN6_ROOM_BOUNDS_DEV;
const MOVE = KEVIN6_MOVEMENT_BOUNDS_DEV;
export const KEVIN6_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'k6_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k6_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k6_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'k6_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const KEVIN6_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...KEVIN6_STATION_COLLISION_BOXES_DEV,
  ...KEVIN6_WALL_COLLISION_BOXES_DEV
];

export function isKevin6CourseWalkable(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) &&
    x >= MOVE.minX && x <= MOVE.maxX && z >= MOVE.minZ && z <= MOVE.maxZ &&
    KEVIN6_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
}

export function getKevin6CourseSpawnPose(actorId: string): Kevin6SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getKevin6SpawnPose(seat - 1);
}

export const KEVIN6_INITIAL_CONTAINER_IDS_DEV: readonly string[] = KEVIN6_STATIONS_DEV.flatMap(
  ({ initialContainer }) => initialContainer ? [initialContainer.containerId] : []
);

export const KEVIN6_COURSE_METADATA = {
  courseId: KEVIN6_COURSE_ID,
  titleKo: KEVIN6_COURSE_TITLE_KO,
  recipeIds: KEVIN6_RECIPE_IDS,
  crateIngredients: KEVIN6_CRATE_INGREDIENTS,
  durationSecondsDev: KEVIN6_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: KEVIN6_STATIONS_DEV,
  collisionBoxesDev: KEVIN6_COLLISION_BOXES_DEV,
  floorRectsDev: KEVIN6_FLOOR_RECTS_DEV,
  walkableRectsDev: KEVIN6_WALKABLE_RECTS_DEV,
  movementBoundsDev: KEVIN6_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: KEVIN6_THROW_BOUNDS_DEV,
  viewBoundsDev: KEVIN6_VIEW_BOUNDS_DEV,
  spawnPosesDev: KEVIN6_SPAWN_POSES_DEV,
  initialContainerIdsDev: KEVIN6_INITIAL_CONTAINER_IDS_DEV,
  source: KEVIN6_SOURCE_METADATA
} as const;
