import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory64SpawnPose,
  STORY64_COURSE_ID,
  STORY64_COURSE_TITLE_KO,
  STORY64_CRATE_INGREDIENTS,
  STORY64_FLOOR_RECTS_DEV,
  STORY64_FLOOR_TOP_Y_DEV,
  STORY64_MOVEMENT_BOUNDS_DEV,
  STORY64_OFF_FLOOR_HAZARD,
  STORY64_RECIPE_IDS,
  STORY64_ROOM_BOUNDS_DEV,
  STORY64_ROUND_DURATION_SECONDS_DEV,
  STORY64_SOURCE_METADATA,
  STORY64_SPAWN_POSES_DEV,
  STORY64_STATION_HALF_GRID_DEV,
  STORY64_STATION_IDS,
  STORY64_THROW_BOUNDS_DEV,
  STORY64_VIEW_BOUNDS_DEV,
  STORY64_WALKABLE_RECTS_DEV,
  type Story64SpawnPoseDev
} from './Story64KitchenLayout';

export * from './Story64KitchenLayout';

const FACE_NORTH = 0;
const FACE_SOUTH = Math.PI;
const FACE_EAST = -Math.PI / 2;
const FACE_WEST = Math.PI / 2;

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
    position: [x, STORY64_FLOOR_TOP_Y_DEV, z],
    workPoint: [x, workHeight(simKind), z],
    rotationY,
    ...options
  };
}

const IDS = STORY64_STATION_IDS;

/**
 * The oven bowls receive chopped pizza ingredients directly. Their bake batch builds the
 * catalog's baked assembly, then the shared interaction transfers it to a clean plate.
 * Finished mixer batches pour into the docked steamers for the dumpling recipes.
 */
export const STORY64_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  // West platform: flour, filling and prep on the north edge.
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -5.6, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'flour' }),
  station(IDS.beefCrate, '소고기 상자', 'ingredient_crate', 'crate', -4.725, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'beef' }),
  station(IDS.carrotCrate, '당근 상자', 'ingredient_crate', 'crate', -3.85, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'carrot' }),
  station(IDS.board1, '만두 손질대', 'chopping_board', 'chopping_board', -2.8, -3.9, FACE_NORTH),

  // West mixing and steaming run.
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', -6, -1.75, FACE_WEST, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', -6, -0.7, FACE_WEST, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.steamer1, '대나무 찜기 1', 'steamer', 'steamer', -6, 0.7, FACE_WEST, {
    initialContainer: { containerId: 'steamer_1', kind: 'bamboo_steamer' }
  }),
  station(IDS.steamer2, '대나무 찜기 2', 'steamer', 'steamer', -6, 1.75, FACE_WEST, {
    initialContainer: { containerId: 'steamer_2', kind: 'bamboo_steamer' }
  }),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', -5.25, 3.9, FACE_SOUTH),
  station(IDS.plate1, '만두 접시 작업대', 'counter', 'counter', -4.2, 3.9, FACE_SOUTH, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),

  // East platform: pizza supplies on the north and oven work on the east edge.
  station(IDS.pizzaDoughCrate, '피자 도우 상자', 'ingredient_crate', 'crate', 2.8, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'pizza_dough' }),
  station(IDS.tomatoCrate, '토마토 상자', 'ingredient_crate', 'crate', 3.85, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'tomato' }),
  station(IDS.cheeseCrate, '치즈 상자', 'ingredient_crate', 'crate', 4.725, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'cheese' }),
  station(IDS.pepperoniCrate, '페퍼로니 상자', 'ingredient_crate', 'crate', 5.6, -3.9, FACE_NORTH, { defaultCrateIngredientId: 'pepperoni' }),
  station(IDS.board2, '피자 손질대', 'chopping_board', 'chopping_board', 6, -2.1, FACE_EAST),
  station(IDS.oven1, '피자 오븐 1', 'oven', 'oven', 6, -0.7, FACE_EAST, {
    initialContainer: { containerId: 'mixing_bowl_3', kind: 'mixing_bowl' }
  }),
  station(IDS.oven2, '피자 오븐 2', 'oven', 'oven', 6, 0.7, FACE_EAST, {
    initialContainer: { containerId: 'mixing_bowl_4', kind: 'mixing_bowl' }
  }),
  station(IDS.plate2, '피자 접시 작업대', 'counter', 'counter', 6, 2.1, FACE_EAST, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  // The south bridge lands next to plating and the common service bank.
  station(IDS.plate3, '배식 접시 작업대', 'counter', 'counter', 2.8, 3.9, FACE_SOUTH, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.serving, '배식대', 'serving_station', 'serving', 3.85, 3.9, FACE_SOUTH),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 4.9, 3.9, FACE_SOUTH),
  station(IDS.sink, '싱크대', 'sink', 'sink', 5.95, 3.9, FACE_SOUTH),
];

function stationBox(placement: Kitchen34StationPlacement): StaticBoxXZ {
  const [x, , z] = placement.position;
  const half = STORY64_STATION_HALF_GRID_DEV;
  const rounded = (value: number): number => Number(value.toFixed(4));
  return {
    id: placement.stationId,
    minX: rounded(x - half),
    maxX: rounded(x + half),
    minZ: rounded(z - half),
    maxZ: rounded(z + half)
  };
}

export const STORY64_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY64_STATIONS_DEV.map(stationBox);

const ROOM = STORY64_ROOM_BOUNDS_DEV;
const MOVE = STORY64_MOVEMENT_BOUNDS_DEV;
export const STORY64_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's64_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's64_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's64_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's64_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY64_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY64_STATION_COLLISION_BOXES_DEV,
  ...STORY64_WALL_COLLISION_BOXES_DEV
];

export function isStory64CourseWalkable(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) &&
    x >= MOVE.minX && x <= MOVE.maxX && z >= MOVE.minZ && z <= MOVE.maxZ &&
    STORY64_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
}

export function getStory64CourseSpawnPose(actorId: string): Story64SpawnPoseDev {
  const seat = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  return getStory64SpawnPose(seat - 1);
}

export const STORY64_INITIAL_CONTAINER_IDS_DEV: readonly string[] = STORY64_STATIONS_DEV.flatMap(
  ({ initialContainer }) => initialContainer ? [initialContainer.containerId] : []
);

export const STORY64_COURSE_METADATA = {
  courseId: STORY64_COURSE_ID,
  titleKo: STORY64_COURSE_TITLE_KO,
  recipeIds: STORY64_RECIPE_IDS,
  crateIngredients: STORY64_CRATE_INGREDIENTS,
  durationSecondsDev: STORY64_ROUND_DURATION_SECONDS_DEV,
  requiresWashOnReturn: true,
  offFloorHazard: STORY64_OFF_FLOOR_HAZARD,
  stations: STORY64_STATIONS_DEV,
  collisionBoxesDev: STORY64_COLLISION_BOXES_DEV,
  floorRectsDev: STORY64_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY64_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY64_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY64_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY64_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY64_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY64_INITIAL_CONTAINER_IDS_DEV,
  source: STORY64_SOURCE_METADATA
} as const;
