import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getKevin7SpawnPose,
  KEVIN7_COURSE_ID,
  KEVIN7_COURSE_TITLE_KO,
  KEVIN7_CRATE_INGREDIENTS,
  KEVIN7_FLOOR_RECTS_DEV,
  KEVIN7_FLOOR_TOP_Y_DEV,
  KEVIN7_MOVEMENT_BOUNDS_DEV,
  KEVIN7_RECIPE_IDS,
  KEVIN7_ROOM_BOUNDS_DEV,
  KEVIN7_ROUND_DURATION_SECONDS_DEV,
  KEVIN7_SOURCE_METADATA,
  KEVIN7_SPAWN_POSES_DEV,
  KEVIN7_STATION_HALF_GRID_DEV,
  KEVIN7_STATION_IDS,
  KEVIN7_THROW_BOUNDS_DEV,
  KEVIN7_VIEW_BOUNDS_DEV,
  KEVIN7_WALKABLE_RECTS_DEV,
  type Kevin7SpawnPoseDev
} from './Kevin7KitchenLayout';

export * from './Kevin7KitchenLayout';

const FACE_NORTH = 0;
const FACE_SOUTH = Math.PI;
const FACE_EAST = -Math.PI / 2;
const FACE_WEST = Math.PI / 2;

function workHeight(kind: Kitchen34StationPlacement['simKind']): number {
  switch (kind) {
    case 'trash_bin': return 0.82;
    case 'chopping_board': case 'return_station': case 'sink': return 0.84;
    case 'hob': return 0.864;
    case 'deep_fryer': return 0.827;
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
    position: [x, KEVIN7_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = KEVIN7_STATION_IDS;

export const KEVIN7_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  // North supply run: salad vegetables to the west, burger supplies to the east.
  station(IDS.lettuceCrate, '양상추 상자', 'ingredient_crate', 'crate', -4.2, -3.55, FACE_NORTH, {
    defaultCrateIngredientId: 'lettuce'
  }),
  station(IDS.tomatoCrate, '토마토 상자', 'ingredient_crate', 'crate', -3.5, -3.55, FACE_NORTH, {
    defaultCrateIngredientId: 'tomato'
  }),
  station(IDS.cucumberCrate, '오이 상자', 'ingredient_crate', 'crate', -2.8, -3.55, FACE_NORTH, {
    defaultCrateIngredientId: 'cucumber'
  }),
  station(IDS.bunCrate, '버거 빵 상자', 'ingredient_crate', 'crate', 1.4, -3.55, FACE_NORTH, {
    defaultCrateIngredientId: 'burger_bun'
  }),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', 2.1, -3.55, FACE_NORTH, {
    defaultCrateIngredientId: 'beef'
  }),
  station(IDS.cheeseCrate, '치즈 상자', 'ingredient_crate', 'crate', 2.8, -3.55, FACE_NORTH, {
    defaultCrateIngredientId: 'cheese'
  }),

  // Central prep island and pass counters.
  station(IDS.pass1, '준비 작업대 1', 'counter', 'counter', -1.05, 0.35, FACE_NORTH),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -0.35, 0.35, FACE_NORTH),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', 0.35, 0.35, FACE_SOUTH),
  station(IDS.pass2, '준비 작업대 2', 'counter', 'counter', 1.05, 0.35, FACE_SOUTH),

  // South fry bank, with a plate next to the two independent baskets.
  station(IDS.chickenCrate, '닭고기 상자', 'ingredient_crate', 'crate', -3.5, 3.55, FACE_SOUTH, {
    defaultCrateIngredientId: 'chicken'
  }),
  station(IDS.potatoCrate, '감자 상자', 'ingredient_crate', 'crate', -2.8, 3.55, FACE_SOUTH, {
    defaultCrateIngredientId: 'potato'
  }),
  station(IDS.fryer1, '튀김기 1', 'deep_fryer', 'deep_fryer', -1.4, 3.55, FACE_SOUTH, {
    initialContainer: { containerId: 'fry_basket_1', kind: 'fry_basket' }
  }),
  station(IDS.fryer2, '튀김기 2', 'deep_fryer', 'deep_fryer', -0.35, 3.55, FACE_SOUTH, {
    initialContainer: { containerId: 'fry_basket_2', kind: 'fry_basket' }
  }),
  station(IDS.plate2, '접시 작업대 2', 'counter', 'counter', 0.7, 3.55, FACE_SOUTH, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 3.5, 3.55, FACE_SOUTH),

  // East griddle bank.
  station(IDS.panHob1, '팬 레인지 1', 'hob', 'pan_hob', 5.65, -1.4, FACE_EAST, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.panHob2, '팬 레인지 2', 'hob', 'pan_hob', 5.65, -0.35, FACE_EAST, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(IDS.plate3, '접시 작업대 3', 'counter', 'counter', 5.65, 1.05, FACE_EAST, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),

  // West serving and dishwashing bank.
  station(IDS.plate1, '접시 작업대 1', 'counter', 'counter', -5.65, -2.45, FACE_WEST, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.serving, '배식대', 'serving_station', 'serving', -5.65, -1.4, FACE_WEST),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', -5.65, 0, FACE_WEST),
  station(IDS.sink, '싱크대', 'sink', 'sink', -5.65, 1.4, FACE_WEST),
];

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = KEVIN7_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const KEVIN7_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  KEVIN7_STATIONS_DEV.map(stationBox);

const ROOM = KEVIN7_ROOM_BOUNDS_DEV;
const MOVE = KEVIN7_MOVEMENT_BOUNDS_DEV;
export const KEVIN7_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'k7_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k7_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k7_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'k7_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const KEVIN7_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...KEVIN7_STATION_COLLISION_BOXES_DEV,
  ...KEVIN7_WALL_COLLISION_BOXES_DEV
];

export function isKevin7CourseWalkable(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) &&
    x >= MOVE.minX && x <= MOVE.maxX && z >= MOVE.minZ && z <= MOVE.maxZ &&
    KEVIN7_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
}

export function getKevin7CourseSpawnPose(actorId: string): Kevin7SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getKevin7SpawnPose(seat - 1);
}

export const KEVIN7_INITIAL_CONTAINER_IDS_DEV: readonly string[] = KEVIN7_STATIONS_DEV.flatMap(
  ({ initialContainer }) => initialContainer ? [initialContainer.containerId] : []
);

export const KEVIN7_COURSE_METADATA = {
  courseId: KEVIN7_COURSE_ID,
  titleKo: KEVIN7_COURSE_TITLE_KO,
  recipeIds: KEVIN7_RECIPE_IDS,
  crateIngredients: KEVIN7_CRATE_INGREDIENTS,
  durationSecondsDev: KEVIN7_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: KEVIN7_STATIONS_DEV,
  collisionBoxesDev: KEVIN7_COLLISION_BOXES_DEV,
  floorRectsDev: KEVIN7_FLOOR_RECTS_DEV,
  walkableRectsDev: KEVIN7_WALKABLE_RECTS_DEV,
  movementBoundsDev: KEVIN7_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: KEVIN7_THROW_BOUNDS_DEV,
  viewBoundsDev: KEVIN7_VIEW_BOUNDS_DEV,
  spawnPosesDev: KEVIN7_SPAWN_POSES_DEV,
  initialContainerIdsDev: KEVIN7_INITIAL_CONTAINER_IDS_DEV,
  source: KEVIN7_SOURCE_METADATA
} as const;
