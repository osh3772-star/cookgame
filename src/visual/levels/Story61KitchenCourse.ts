import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory61SpawnPose,
  STORY61_COURSE_ID,
  STORY61_COURSE_TITLE_KO,
  STORY61_CRATE_INGREDIENTS,
  STORY61_FLOOR_RECTS_DEV,
  STORY61_FLOOR_TOP_Y_DEV,
  STORY61_MOVEMENT_BOUNDS_DEV,
  STORY61_RECIPE_IDS,
  STORY61_ROOM_BOUNDS_DEV,
  STORY61_ROUND_DURATION_SECONDS_DEV,
  STORY61_SOURCE_METADATA,
  STORY61_SPAWN_POSES_DEV,
  STORY61_STATION_HALF_GRID_DEV,
  STORY61_STATION_IDS,
  STORY61_THROW_BOUNDS_DEV,
  STORY61_VIEW_BOUNDS_DEV,
  STORY61_WALKABLE_RECTS_DEV,
  type Story61SpawnPoseDev
} from './Story61KitchenLayout';

export * from './Story61KitchenLayout';

const FACE_NORTH = 0;
const FACE_SOUTH = Math.PI;
const FACE_EAST = -Math.PI / 2;

function workHeight(kind: Kitchen34StationPlacement['simKind']): number {
  switch (kind) {
    case 'oven': case 'trash_bin': return 0.82;
    case 'chopping_board': case 'return_station': case 'sink': return 0.84;
    case 'stand_mixer': return 0.86;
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
    position: [x, STORY61_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = STORY61_STATION_IDS;

/**
 * The ovens start with empty receiving bowls. Pouring completed mixer batter into those bowls
 * queues baking through the existing shared interaction.
 */
export const STORY61_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  // North baking and serving bank.
  station(IDS.oven1, '오븐 1', 'oven', 'oven', -2.8, -3.2, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_3', kind: 'mixing_bowl' }
  }),
  station(IDS.plate1, '접시 작업대 1', 'counter', 'counter', -1.75, -3.2, FACE_NORTH, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.oven2, '오븐 2', 'oven', 'oven', -0.7, -3.2, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_4', kind: 'mixing_bowl' }
  }),
  station(IDS.plate2, '접시 작업대 2', 'counter', 'counter', 0.7, -3.2, FACE_NORTH, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.serving, '케이크 배식대', 'serving_station', 'serving', 2.1, -3.2, FACE_NORTH),

  // South prep run. The crate bank feeds the chopping boards and mixers to its east.
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -4.2, 3.2, FACE_SOUTH, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.eggCrate, '달걀 상자', 'ingredient_crate', 'crate', -3.5, 3.2, FACE_SOUTH, {
    defaultCrateIngredientId: 'egg'
  }),
  station(IDS.honeyCrate, '꿀 상자', 'ingredient_crate', 'crate', -2.8, 3.2, FACE_SOUTH, {
    defaultCrateIngredientId: 'honey'
  }),
  station(IDS.chocolateCrate, '초콜릿 상자', 'ingredient_crate', 'crate', -2.1, 3.2, FACE_SOUTH, {
    defaultCrateIngredientId: 'chocolate'
  }),
  station(IDS.carrotCrate, '당근 상자', 'ingredient_crate', 'crate', -1.4, 3.2, FACE_SOUTH, {
    defaultCrateIngredientId: 'carrot'
  }),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -0.7, 3.2, FACE_SOUTH),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', 0.7, 3.2, FACE_SOUTH),
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', 1.4, 3.2, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 2.45, 3.2, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.plate3, '접시 작업대 3', 'counter', 'counter', 3.5, 3.2, FACE_SOUTH, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),

  // East wash and disposal lane.
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 4.95, -1.75, FACE_EAST),
  station(IDS.sink, '싱크대', 'sink', 'sink', 4.95, -0.7, FACE_EAST),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 4.95, 1.4, FACE_EAST),
];

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = STORY61_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const STORY61_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY61_STATIONS_DEV.map(stationBox);

const ROOM = STORY61_ROOM_BOUNDS_DEV;
const MOVE = STORY61_MOVEMENT_BOUNDS_DEV;
export const STORY61_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's61_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's61_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's61_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's61_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY61_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY61_STATION_COLLISION_BOXES_DEV,
  ...STORY61_WALL_COLLISION_BOXES_DEV
];

export function isStory61CourseWalkable(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) &&
    x >= MOVE.minX && x <= MOVE.maxX && z >= MOVE.minZ && z <= MOVE.maxZ &&
    STORY61_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
}

export function getStory61CourseSpawnPose(actorId: string): Story61SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getStory61SpawnPose(seat - 1);
}

export const STORY61_INITIAL_CONTAINER_IDS_DEV: readonly string[] = STORY61_STATIONS_DEV.flatMap(
  ({ initialContainer }) => initialContainer ? [initialContainer.containerId] : []
);

export const STORY61_COURSE_METADATA = {
  courseId: STORY61_COURSE_ID,
  titleKo: STORY61_COURSE_TITLE_KO,
  recipeIds: STORY61_RECIPE_IDS,
  crateIngredients: STORY61_CRATE_INGREDIENTS,
  durationSecondsDev: STORY61_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: STORY61_STATIONS_DEV,
  collisionBoxesDev: STORY61_COLLISION_BOXES_DEV,
  floorRectsDev: STORY61_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY61_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY61_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY61_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY61_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY61_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY61_INITIAL_CONTAINER_IDS_DEV,
  source: STORY61_SOURCE_METADATA
} as const;
