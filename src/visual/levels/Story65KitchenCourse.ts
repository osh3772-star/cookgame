/**
 * Story 6-5 Burrito & Cake Gauntlet course stations, colliders, walkability, and spawns.
 */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory65SpawnPose,
  STORY65_COURSE_ID,
  STORY65_COURSE_TITLE_KO,
  STORY65_CRATE_INGREDIENTS,
  STORY65_FLOOR_RECTS_DEV,
  STORY65_FLOOR_TOP_Y_DEV,
  STORY65_LEVEL_ID,
  STORY65_MOVEMENT_BOUNDS_DEV,
  STORY65_RECIPE_IDS,
  STORY65_ROOM_BOUNDS_DEV,
  STORY65_ROUND_DURATION_SECONDS_DEV,
  STORY65_SOURCE_METADATA,
  STORY65_SPAWN_POSES_DEV,
  STORY65_STATION_HALF_GRID_DEV,
  STORY65_STATION_IDS,
  STORY65_THROW_BOUNDS_DEV,
  STORY65_VIEW_BOUNDS_DEV,
  STORY65_WALKABLE_RECTS_DEV,
  type Story65SpawnPoseDev
} from './Story65KitchenLayout';

export * from './Story65KitchenLayout';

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
    position: [x, STORY65_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = STORY65_STATION_IDS;

export const STORY65_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  // North hot bank, ovens, plating & serving/wash line (z = -3.15).
  station(IDS.oven1, '케이크 오븐 1', 'oven', 'oven', -4.9, -3.15, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_3', kind: 'mixing_bowl' }
  }),
  station(IDS.oven2, '케이크 오븐 2', 'oven', 'oven', -3.85, -3.15, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_4', kind: 'mixing_bowl' }
  }),
  station(IDS.hobPot1, '쌀 냄비 화구', 'hob', 'hob', -2.45, -3.15, FACE_NORTH, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.pan1, '프라이팬 화구 1', 'hob', 'pan_hob', -1.4, -3.15, FACE_NORTH, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.pan2, '프라이팬 화구 2', 'hob', 'pan_hob', -0.7, -3.15, FACE_NORTH, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(IDS.plate1, '접시 작업대 1', 'counter', 'counter', 0.7, -3.15, FACE_NORTH, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '접시 작업대 2', 'counter', 'counter', 1.4, -3.15, FACE_NORTH, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.serving, '배식대', 'serving_station', 'serving', 2.8, -3.15, FACE_NORTH),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 4.2, -3.15, FACE_NORTH),
  station(IDS.sink, '싱크대', 'sink', 'sink', 5.25, -3.15, FACE_NORTH),

  // Center corridor plating island (z = 0, surrounded by >= 2.45u hallways).
  station(IDS.centerCounterWest, '중앙 보조대 (서)', 'counter', 'counter', -0.7, 0, FACE_NORTH),
  station(IDS.plate3, '접시 작업대 3', 'counter', 'counter', 0, 0, FACE_NORTH, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.centerCounterEast, '중앙 보조대 (동)', 'counter', 'counter', 0.7, 0, FACE_NORTH),

  // South ingredient crates, chopping boards, mixers & trash (z = 3.15).
  station(IDS.tortillaCrate, '토르티야 상자', 'ingredient_crate', 'crate', -5.25, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'tortilla'
  }),
  station(IDS.riceCrate, '쌀 상자', 'ingredient_crate', 'crate', -4.55, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'rice'
  }),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', -3.85, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'beef'
  }),
  station(IDS.chickenCrate, '닭고기 상자', 'ingredient_crate', 'crate', -3.15, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'chicken'
  }),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -2.1, 3.15, FACE_SOUTH),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', -1.4, 3.15, FACE_SOUTH),
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -0.35, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.eggCrate, '달걀 상자', 'ingredient_crate', 'crate', 0.35, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'egg'
  }),
  station(IDS.honeyCrate, '꿀 상자', 'ingredient_crate', 'crate', 1.05, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'honey'
  }),
  station(IDS.chocolateCrate, '초콜릿 상자', 'ingredient_crate', 'crate', 1.75, 3.15, FACE_SOUTH, {
    defaultCrateIngredientId: 'chocolate'
  }),
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', 2.8, 3.15, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 3.85, 3.15, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.25, 3.15, FACE_SOUTH)
];

export const STORY65_STATION_PLACEMENTS = STORY65_STATIONS_DEV;

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = STORY65_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const STORY65_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY65_STATIONS_DEV.map(stationBox);

const ROOM = STORY65_ROOM_BOUNDS_DEV;
const MOVE = STORY65_MOVEMENT_BOUNDS_DEV;
export const STORY65_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's65_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's65_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's65_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's65_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY65_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY65_STATION_COLLISION_BOXES_DEV,
  ...STORY65_WALL_COLLISION_BOXES_DEV
];

export const STORY65_STATIC_COLLIDERS_DEV = STORY65_COLLISION_BOXES_DEV;

export function isStory65CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    STORY65_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

export function getStory65CourseSpawnPose(actorId: string): Story65SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getStory65SpawnPose(seat - 1);
}

export const STORY65_INITIAL_CONTAINER_IDS_DEV: readonly string[] = STORY65_STATIONS_DEV.flatMap(
  ({ initialContainer }) => (initialContainer ? [initialContainer.containerId] : [])
);

export const STORY65_COURSE_METADATA = {
  courseId: STORY65_COURSE_ID,
  levelId: STORY65_LEVEL_ID,
  titleKo: STORY65_COURSE_TITLE_KO,
  recipeIds: STORY65_RECIPE_IDS,
  crateIngredients: STORY65_CRATE_INGREDIENTS,
  durationSecondsDev: STORY65_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: STORY65_STATIONS_DEV,
  collisionBoxesDev: STORY65_COLLISION_BOXES_DEV,
  floorRectsDev: STORY65_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY65_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY65_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY65_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY65_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY65_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY65_INITIAL_CONTAINER_IDS_DEV,
  source: STORY65_SOURCE_METADATA
} as const;
