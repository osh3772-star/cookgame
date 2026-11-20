/**
 * Kevin 8 Grand Challenge Kitchen course stations, colliders, walkability, and spawns.
 */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getKevin8SpawnPose,
  KEVIN8_COURSE_ID,
  KEVIN8_COURSE_TITLE_KO,
  KEVIN8_CRATE_INGREDIENTS,
  KEVIN8_FLOOR_RECTS_DEV,
  KEVIN8_FLOOR_TOP_Y_DEV,
  KEVIN8_LEVEL_ID,
  KEVIN8_MOVEMENT_BOUNDS_DEV,
  KEVIN8_RECIPE_IDS,
  KEVIN8_ROOM_BOUNDS_DEV,
  KEVIN8_ROUND_DURATION_SECONDS_DEV,
  KEVIN8_SOURCE_METADATA,
  KEVIN8_SPAWN_POSES_DEV,
  KEVIN8_STATION_HALF_GRID_DEV,
  KEVIN8_STATION_IDS,
  KEVIN8_THROW_BOUNDS_DEV,
  KEVIN8_VIEW_BOUNDS_DEV,
  KEVIN8_WALKABLE_RECTS_DEV,
  type Kevin8SpawnPoseDev
} from './Kevin8KitchenLayout';

export * from './Kevin8KitchenLayout';

const FACE_NORTH = 0;
const FACE_SOUTH = Math.PI;

function workHeight(kind: Kitchen34StationPlacement['simKind']): number {
  switch (kind) {
    case 'oven':
    case 'trash_bin':
      return 0.82;
    case 'chopping_board':
    case 'return_station':
    case 'sink':
      return 0.84;
    case 'stand_mixer':
      return 0.86;
    case 'hob':
      return 0.864;
    case 'serving_station':
      return 0.869;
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
  options: Pick<Kitchen34StationPlacement, 'initialContainer' | 'defaultCrateIngredientId'> = {}
): Kitchen34StationPlacement {
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position: [x, KEVIN8_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = KEVIN8_STATION_IDS;

/**
 * North cooking, service, wash & mixing bank (z = -3.5):
 * oven1 holds mixing_bowl_3 for chocolate cake; oven2 stays open for plated chicken pizza.
 */
export const KEVIN8_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  station(IDS.oven1, '오븐 1 (케이크)', 'oven', 'oven', -6.65, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_3', kind: 'mixing_bowl' }
  }),
  station(IDS.oven2, '오븐 2 (피자)', 'oven', 'oven', -5.95, -3.5, FACE_NORTH),
  station(IDS.hobPot1, '냄비 화구 1', 'hob', 'hob', -5.25, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.hobPot2, '냄비 화구 2', 'hob', 'hob', -4.55, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  station(IDS.pan1, '프라이팬 화구 1', 'hob', 'pan_hob', -3.85, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.pan2, '프라이팬 화구 2', 'hob', 'pan_hob', -3.15, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),

  station(IDS.serving, '그랜드 배식대', 'serving_station', 'serving', -1.05, -3.5, FACE_NORTH),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', -0.35, -3.5, FACE_NORTH),
  station(IDS.sink, '싱크대', 'sink', 'sink', 0.35, -3.5, FACE_NORTH),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 1.05, -3.5, FACE_NORTH),

  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', 3.15, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 3.85, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),

  // Twin-corridor center prep & clean plate spine (z = 0, >= 2.8u halls & >= 5.25u end lanes).
  station(IDS.board1, '중앙 도마 1', 'chopping_board', 'chopping_board', -2.1, 0, FACE_NORTH),
  station(IDS.board2, '중앙 도마 2', 'chopping_board', 'chopping_board', -1.4, 0, FACE_NORTH),
  station(IDS.plate1, '접시 작업대 1', 'counter', 'counter', -0.7, 0, FACE_NORTH, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '접시 작업대 2', 'counter', 'counter', 0, 0, FACE_NORTH, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.plate3, '접시 작업대 3', 'counter', 'counter', 0.7, 0, FACE_NORTH, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.plate4, '접시 작업대 4', 'counter', 'counter', 1.4, 0, FACE_NORTH, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),

  // South supply line (14 crates flush along z = 3.5 with >= 2.8u open ends).
  station(IDS.riceCrate, '쌀 상자', 'ingredient_crate', 'crate', -4.55, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'rice'
  }),
  station(IDS.noriCrate, '김 상자', 'ingredient_crate', 'crate', -3.85, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'nori'
  }),
  station(IDS.fishCrate, '생선 상자', 'ingredient_crate', 'crate', -3.15, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'fish'
  }),
  station(IDS.shrimpCrate, '새우 상자', 'ingredient_crate', 'crate', -2.45, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'shrimp'
  }),
  station(IDS.cucumberCrate, '오이 상자', 'ingredient_crate', 'crate', -1.75, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'cucumber'
  }),
  station(IDS.pastaCrate, '파스타 면 상자', 'ingredient_crate', 'crate', -1.05, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'pasta'
  }),
  station(IDS.pizzaDoughCrate, '피자 도우 상자', 'ingredient_crate', 'crate', -0.35, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'pizza_dough'
  }),
  station(IDS.tomatoCrate, '토마토 상자', 'ingredient_crate', 'crate', 0.35, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'tomato'
  }),
  station(IDS.cheeseCrate, '치즈 상자', 'ingredient_crate', 'crate', 1.05, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'cheese'
  }),
  station(IDS.chickenCrate, '닭고기 상자', 'ingredient_crate', 'crate', 1.75, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'chicken'
  }),
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', 2.45, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.eggCrate, '달걀 상자', 'ingredient_crate', 'crate', 3.15, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'egg'
  }),
  station(IDS.honeyCrate, '꿀 상자', 'ingredient_crate', 'crate', 3.85, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'honey'
  }),
  station(IDS.chocolateCrate, '초콜릿 상자', 'ingredient_crate', 'crate', 4.55, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'chocolate'
  })
];

export const KEVIN8_STATION_PLACEMENTS = KEVIN8_STATIONS_DEV;

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = KEVIN8_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const KEVIN8_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  KEVIN8_STATIONS_DEV.map(stationBox);

const ROOM = KEVIN8_ROOM_BOUNDS_DEV;
const MOVE = KEVIN8_MOVEMENT_BOUNDS_DEV;
export const KEVIN8_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'kv8_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'kv8_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'kv8_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'kv8_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const KEVIN8_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...KEVIN8_STATION_COLLISION_BOXES_DEV,
  ...KEVIN8_WALL_COLLISION_BOXES_DEV
];

export const KEVIN8_STATIC_COLLIDERS_DEV = KEVIN8_COLLISION_BOXES_DEV;

export function isKevin8CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    KEVIN8_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

export function getKevin8CourseSpawnPose(actorId: string): Kevin8SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getKevin8SpawnPose(seat - 1);
}

export const KEVIN8_INITIAL_CONTAINER_IDS_DEV: readonly string[] = KEVIN8_STATIONS_DEV.flatMap(
  ({ initialContainer }) => (initialContainer ? [initialContainer.containerId] : [])
);

export const KEVIN8_COURSE_METADATA = {
  courseId: KEVIN8_COURSE_ID,
  levelId: KEVIN8_LEVEL_ID,
  titleKo: KEVIN8_COURSE_TITLE_KO,
  recipeIds: KEVIN8_RECIPE_IDS,
  crateIngredients: KEVIN8_CRATE_INGREDIENTS,
  durationSecondsDev: KEVIN8_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: KEVIN8_STATIONS_DEV,
  collisionBoxesDev: KEVIN8_COLLISION_BOXES_DEV,
  floorRectsDev: KEVIN8_FLOOR_RECTS_DEV,
  walkableRectsDev: KEVIN8_WALKABLE_RECTS_DEV,
  movementBoundsDev: KEVIN8_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: KEVIN8_THROW_BOUNDS_DEV,
  viewBoundsDev: KEVIN8_VIEW_BOUNDS_DEV,
  spawnPosesDev: KEVIN8_SPAWN_POSES_DEV,
  initialContainerIdsDev: KEVIN8_INITIAL_CONTAINER_IDS_DEV,
  source: KEVIN8_SOURCE_METADATA
} as const;
