import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory62SpawnPose,
  STORY62_COURSE_ID,
  STORY62_COURSE_TITLE_KO,
  STORY62_CRATE_INGREDIENTS,
  STORY62_FLOOR_RECTS_DEV,
  STORY62_FLOOR_TOP_Y_DEV,
  STORY62_MOVEMENT_BOUNDS_DEV,
  STORY62_RECIPE_IDS,
  STORY62_ROOM_BOUNDS_DEV,
  STORY62_ROUND_DURATION_SECONDS_DEV,
  STORY62_SOURCE_METADATA,
  STORY62_SPAWN_POSES_DEV,
  STORY62_STATION_HALF_GRID_DEV,
  STORY62_STATION_IDS,
  STORY62_THROW_BOUNDS_DEV,
  STORY62_VIEW_BOUNDS_DEV,
  STORY62_WALKABLE_RECTS_DEV,
  type Story62SpawnPoseDev
} from './Story62KitchenLayout';

export * from './Story62KitchenLayout';

const FACE_NORTH = 0;
const FACE_SOUTH = Math.PI;
const FACE_EAST = -Math.PI / 2;
const FACE_WEST = Math.PI / 2;

function workHeight(kind: Kitchen34StationPlacement['simKind']): number {
  switch (kind) {
    case 'oven': case 'trash_bin': return 0.82;
    case 'chopping_board': case 'return_station': case 'sink': return 0.84;
    case 'stand_mixer': return 0.86;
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
    position: [x, STORY62_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = STORY62_STATION_IDS;

/**
 * The ovens start with empty receiving bowls. Pouring completed mixer batter into those bowls
 * queues baking through the existing shared interaction.
 */
export const STORY62_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  // North bake bank and service side.
  station(IDS.oven1, '케이크 오븐 1', 'oven', 'oven', -4.2, -3.55, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_3', kind: 'mixing_bowl' }
  }),
  station(IDS.oven2, '케이크 오븐 2', 'oven', 'oven', -2.8, -3.55, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_4', kind: 'mixing_bowl' }
  }),
  station(IDS.plate1, '접시 작업대 1', 'counter', 'counter', -1.75, -3.55, FACE_NORTH, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.serving, '배식대', 'serving_station', 'serving', 0, -3.55, FACE_NORTH),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 1.4, -3.55, FACE_NORTH),
  station(IDS.sink, '싱크대', 'sink', 'sink', 2.45, -3.55, FACE_NORTH),

  // East griddle bank. The existing hob + pan pair takes the mixed batter.
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.65, -2.1, FACE_EAST),
  station(IDS.pan1, '팬케이크 화구 1', 'hob', 'pan_hob', 5.65, -1.05, FACE_EAST, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.pan2, '팬케이크 화구 2', 'hob', 'pan_hob', 5.65, 1.05, FACE_EAST, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(IDS.plate2, '접시 작업대 2', 'counter', 'counter', 5.65, 2.1, FACE_EAST, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  // South supply and shared prep bank.
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -4.2, 3.55, FACE_SOUTH, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.eggCrate, '달걀 상자', 'ingredient_crate', 'crate', -3.5, 3.55, FACE_SOUTH, {
    defaultCrateIngredientId: 'egg'
  }),
  station(IDS.honeyCrate, '꿀 상자', 'ingredient_crate', 'crate', -2.8, 3.55, FACE_SOUTH, {
    defaultCrateIngredientId: 'honey'
  }),
  station(IDS.chocolateCrate, '초콜릿 상자', 'ingredient_crate', 'crate', -2.1, 3.55, FACE_SOUTH, {
    defaultCrateIngredientId: 'chocolate'
  }),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -1.05, 3.55, FACE_SOUTH),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', 0, 3.55, FACE_SOUTH),
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', 1.4, 3.55, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 2.45, 3.55, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.plate3, '접시 작업대 3', 'counter', 'counter', 3.5, 3.55, FACE_SOUTH, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),

  // Short pass-through island, with 2.5u clear at either end before the perimeter banks.
  station(IDS.passNorth, '북쪽 전달대', 'counter', 'counter', 0, -0.35, FACE_EAST),
  station(IDS.passSouth, '남쪽 전달대', 'counter', 'counter', 0, 0.35, FACE_WEST),
];

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = STORY62_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const STORY62_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY62_STATIONS_DEV.map(stationBox);

const ROOM = STORY62_ROOM_BOUNDS_DEV;
const MOVE = STORY62_MOVEMENT_BOUNDS_DEV;
export const STORY62_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's62_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's62_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's62_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's62_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY62_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY62_STATION_COLLISION_BOXES_DEV,
  ...STORY62_WALL_COLLISION_BOXES_DEV
];

export function isStory62CourseWalkable(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) &&
    x >= MOVE.minX && x <= MOVE.maxX && z >= MOVE.minZ && z <= MOVE.maxZ &&
    STORY62_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
}

export function getStory62CourseSpawnPose(actorId: string): Story62SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getStory62SpawnPose(seat - 1);
}

export const STORY62_INITIAL_CONTAINER_IDS_DEV: readonly string[] = STORY62_STATIONS_DEV.flatMap(
  ({ initialContainer }) => initialContainer ? [initialContainer.containerId] : []
);

export const STORY62_COURSE_METADATA = {
  courseId: STORY62_COURSE_ID,
  titleKo: STORY62_COURSE_TITLE_KO,
  recipeIds: STORY62_RECIPE_IDS,
  crateIngredients: STORY62_CRATE_INGREDIENTS,
  durationSecondsDev: STORY62_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: STORY62_STATIONS_DEV,
  collisionBoxesDev: STORY62_COLLISION_BOXES_DEV,
  floorRectsDev: STORY62_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY62_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY62_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY62_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY62_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY62_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY62_INITIAL_CONTAINER_IDS_DEV,
  source: STORY62_SOURCE_METADATA
} as const;
