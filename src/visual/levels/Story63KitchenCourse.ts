import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory63SpawnPose,
  STORY63_COURSE_ID,
  STORY63_COURSE_TITLE_KO,
  STORY63_CRATE_INGREDIENTS,
  STORY63_FLOOR_RECTS_DEV,
  STORY63_FLOOR_TOP_Y_DEV,
  STORY63_MOVEMENT_BOUNDS_DEV,
  STORY63_RECIPE_IDS,
  STORY63_ROOM_BOUNDS_DEV,
  STORY63_ROUND_DURATION_SECONDS_DEV,
  STORY63_SOURCE_METADATA,
  STORY63_SPAWN_POSES_DEV,
  STORY63_STATION_HALF_GRID_DEV,
  STORY63_STATION_IDS,
  STORY63_THROW_BOUNDS_DEV,
  STORY63_VIEW_BOUNDS_DEV,
  STORY63_WALKABLE_RECTS_DEV,
  type Story63SpawnPoseDev
} from './Story63KitchenLayout';

export * from './Story63KitchenLayout';

const FACE_NORTH = 0;
const FACE_SOUTH = Math.PI;
const FACE_EAST = -Math.PI / 2;
const FACE_WEST = Math.PI / 2;

function workHeight(kind: Kitchen34StationPlacement['simKind']): number {
  switch (kind) {
    case 'oven': case 'trash_bin': return 0.82;
    case 'chopping_board': case 'return_station': case 'sink': return 0.84;
    case 'hob': return 0.864;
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
    position: [x, STORY63_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = STORY63_STATION_IDS;

/** Station positions shared by simulation, collision, and equipment mounting. */
export const STORY63_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  // North supply bank. Beef sits at the open end of the shared prep run.
  station(IDS.burgerBunCrate, '버거 빵 상자', 'ingredient_crate', 'crate', -4.2, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'burger_bun' }),
  station(IDS.cheeseCrate, '치즈 상자', 'ingredient_crate', 'crate', -3.15, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'cheese' }),
  station(IDS.lettuceCrate, '양상추 상자', 'ingredient_crate', 'crate', -2.45, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'lettuce' }),
  station(IDS.tomatoCrate, '토마토 상자', 'ingredient_crate', 'crate', -1.75, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'tomato' }),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', 0, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'beef' }),
  station(IDS.pastaCrate, '파스타 면 상자', 'ingredient_crate', 'crate', 2.1, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'pasta' }),
  station(IDS.mushroomCrate, '버섯 상자', 'ingredient_crate', 'crate', 3.15, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'mushroom' }),

  // West burger and east pasta stations.
  station(IDS.pan1, '서쪽 프라이팬 화구', 'hob', 'pan_hob', -5.65, -1.4, FACE_WEST, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.plate1, '서쪽 접시 작업대', 'counter', 'counter', -5.65, 0, FACE_WEST, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.pot1, '파스타 냄비 화구 1', 'hob', 'hob', 5.65, -2.45, FACE_EAST, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.pot2, '파스타 냄비 화구 2', 'hob', 'hob', 5.65, -1.4, FACE_EAST, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  station(IDS.pan2, '동쪽 프라이팬 화구', 'hob', 'pan_hob', 5.65, 0.7, FACE_EAST, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(IDS.plate2, '동쪽 접시 작업대', 'counter', 'counter', 5.65, 2.1, FACE_EAST, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  // The island leaves 2.15u between either end and the perimeter stations.
  station(IDS.board1, '서향 손질대', 'chopping_board', 'chopping_board', 0, -1.05, FACE_EAST),
  station(IDS.prepNorth, '북쪽 전달대', 'counter', 'counter', 0, -0.35, FACE_WEST),
  station(IDS.prepSouth, '남쪽 전달대', 'counter', 'counter', 0, 0.35, FACE_EAST),
  station(IDS.board2, '동향 손질대', 'chopping_board', 'chopping_board', 0, 1.05, FACE_WEST),

  // South service and wash bank.
  station(IDS.sink, '싱크대', 'sink', 'sink', -3.15, 3.9, FACE_SOUTH),
  station(IDS.serving, '배식대', 'serving_station', 'serving', -1.4, 3.9, FACE_SOUTH),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 0, 3.9, FACE_SOUTH),
  station(IDS.plate3, '남쪽 접시 작업대', 'counter', 'counter', 1.4, 3.9, FACE_SOUTH, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 4.2, 3.9, FACE_SOUTH),
];

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = STORY63_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const STORY63_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY63_STATIONS_DEV.map(stationBox);

const ROOM = STORY63_ROOM_BOUNDS_DEV;
const MOVE = STORY63_MOVEMENT_BOUNDS_DEV;
export const STORY63_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's63_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's63_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's63_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's63_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY63_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY63_STATION_COLLISION_BOXES_DEV,
  ...STORY63_WALL_COLLISION_BOXES_DEV
];

export function isStory63CourseWalkable(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) &&
    x >= MOVE.minX && x <= MOVE.maxX && z >= MOVE.minZ && z <= MOVE.maxZ &&
    STORY63_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
}

export function getStory63CourseSpawnPose(actorId: string): Story63SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getStory63SpawnPose(seat - 1);
}

export const STORY63_INITIAL_CONTAINER_IDS_DEV: readonly string[] = STORY63_STATIONS_DEV.flatMap(
  ({ initialContainer }) => initialContainer ? [initialContainer.containerId] : []
);

export const STORY63_COURSE_METADATA = {
  courseId: STORY63_COURSE_ID,
  titleKo: STORY63_COURSE_TITLE_KO,
  recipeIds: STORY63_RECIPE_IDS,
  crateIngredients: STORY63_CRATE_INGREDIENTS,
  durationSecondsDev: STORY63_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: STORY63_STATIONS_DEV,
  collisionBoxesDev: STORY63_COLLISION_BOXES_DEV,
  floorRectsDev: STORY63_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY63_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY63_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY63_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY63_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY63_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY63_INITIAL_CONTAINER_IDS_DEV,
  source: STORY63_SOURCE_METADATA
} as const;
