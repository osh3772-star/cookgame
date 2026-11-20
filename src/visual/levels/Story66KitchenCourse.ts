/**
 * Story 6-6 Unbread Finale Kitchen course stations, colliders, walkability, and spawns.
 */
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory66SpawnPose,
  STORY66_COURSE_ID,
  STORY66_COURSE_TITLE_KO,
  STORY66_CRATE_INGREDIENTS,
  STORY66_FLOOR_RECTS_DEV,
  STORY66_FLOOR_TOP_Y_DEV,
  STORY66_LEVEL_ID,
  STORY66_MOVEMENT_BOUNDS_DEV,
  STORY66_RECIPE_IDS,
  STORY66_ROOM_BOUNDS_DEV,
  STORY66_ROUND_DURATION_SECONDS_DEV,
  STORY66_SOURCE_METADATA,
  STORY66_SPAWN_POSES_DEV,
  STORY66_STATION_HALF_GRID_DEV,
  STORY66_STATION_IDS,
  STORY66_THROW_BOUNDS_DEV,
  STORY66_VIEW_BOUNDS_DEV,
  STORY66_WALKABLE_RECTS_DEV,
  type Story66SpawnPoseDev
} from './Story66KitchenLayout';

export * from './Story66KitchenLayout';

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
    position: [x, STORY66_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = STORY66_STATION_IDS;

/**
 * North bank (z = -3.5): ovens (oven1 pre-seeded with receiving mixing_bowl_3 for cake batter,
 * oven2 open for plated pizza or bowl baking), pasta pot hob, 2 frying pans, serving, return,
 * sink, and trash bin.
 */
export const STORY66_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  station(IDS.oven1, '최종 오븐 1 (케이크)', 'oven', 'oven', -5.6, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'mixing_bowl_3', kind: 'mixing_bowl' }
  }),
  station(IDS.oven2, '최종 오븐 2 (피자)', 'oven', 'oven', -4.2, -3.5, FACE_NORTH),
  station(IDS.hobPot1, '파스타 냄비 화구', 'hob', 'hob', -2.8, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.pan1, '프라이팬 화구 1', 'hob', 'pan_hob', -1.75, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.pan2, '프라이팬 화구 2', 'hob', 'pan_hob', -0.7, -3.5, FACE_NORTH, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(IDS.serving, '왕실 배식대', 'serving_station', 'serving', 0.7, -3.5, FACE_NORTH),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 2.1, -3.5, FACE_NORTH),
  station(IDS.sink, '싱크대', 'sink', 'sink', 3.5, -3.5, FACE_NORTH),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.25, -3.5, FACE_NORTH),

  // Open-ended central prep & plating spine (z = 0, >= 2.8u north/south halls & >= 4.5u end lanes).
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

  // South ingredient crates (all 11 menu ingredients) and 2 stand mixers (z = 3.5).
  station(IDS.burgerBunCrate, '버거 번 상자', 'ingredient_crate', 'crate', -6.3, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'burger_bun'
  }),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', -5.6, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'beef'
  }),
  station(IDS.cheeseCrate, '치즈 상자', 'ingredient_crate', 'crate', -4.9, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'cheese'
  }),
  station(IDS.pizzaDoughCrate, '피자 도우 상자', 'ingredient_crate', 'crate', -4.2, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'pizza_dough'
  }),
  station(IDS.tomatoCrate, '토마토 상자', 'ingredient_crate', 'crate', -3.5, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'tomato'
  }),
  station(IDS.pastaCrate, '파스타 면 상자', 'ingredient_crate', 'crate', -2.8, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'pasta'
  }),
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -1.75, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.eggCrate, '달걀 상자', 'ingredient_crate', 'crate', -1.05, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'egg'
  }),
  station(IDS.honeyCrate, '꿀 상자', 'ingredient_crate', 'crate', -0.35, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'honey'
  }),
  station(IDS.chocolateCrate, '초콜릿 상자', 'ingredient_crate', 'crate', 0.35, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'chocolate'
  }),
  station(IDS.carrotCrate, '당근 상자', 'ingredient_crate', 'crate', 1.05, 3.5, FACE_SOUTH, {
    defaultCrateIngredientId: 'carrot'
  }),
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', 2.45, 3.5, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 3.5, 3.5, FACE_SOUTH, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  })
];

export const STORY66_STATION_PLACEMENTS = STORY66_STATIONS_DEV;

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = STORY66_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const STORY66_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY66_STATIONS_DEV.map(stationBox);

const ROOM = STORY66_ROOM_BOUNDS_DEV;
const MOVE = STORY66_MOVEMENT_BOUNDS_DEV;
export const STORY66_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's66_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's66_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's66_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's66_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY66_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY66_STATION_COLLISION_BOXES_DEV,
  ...STORY66_WALL_COLLISION_BOXES_DEV
];

export const STORY66_STATIC_COLLIDERS_DEV = STORY66_COLLISION_BOXES_DEV;

export function isStory66CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    STORY66_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

export function getStory66CourseSpawnPose(actorId: string): Story66SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getStory66SpawnPose(seat - 1);
}

export const STORY66_INITIAL_CONTAINER_IDS_DEV: readonly string[] = STORY66_STATIONS_DEV.flatMap(
  ({ initialContainer }) => (initialContainer ? [initialContainer.containerId] : [])
);

export const STORY66_COURSE_METADATA = {
  courseId: STORY66_COURSE_ID,
  levelId: STORY66_LEVEL_ID,
  titleKo: STORY66_COURSE_TITLE_KO,
  recipeIds: STORY66_RECIPE_IDS,
  crateIngredients: STORY66_CRATE_INGREDIENTS,
  durationSecondsDev: STORY66_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  stations: STORY66_STATIONS_DEV,
  collisionBoxesDev: STORY66_COLLISION_BOXES_DEV,
  floorRectsDev: STORY66_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY66_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY66_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY66_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY66_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY66_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY66_INITIAL_CONTAINER_IDS_DEV,
  source: STORY66_SOURCE_METADATA
} as const;
