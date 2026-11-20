/**
 * Story 5-4 pancake kitchen course data: interactive stations, colliders, walkability and spawns,
 * shaped for the Kitchen34 `World4CourseKey` course table. Values are DEV (see the layout module).
 *
 * North batter island: flour / egg / chocolate crates + 2 stand mixers (north wall), 2 chocolate
 * chopping boards (west wall), trash (east wall). South pan / service island: 3 pan hobs + serving
 * + plate return (south wall), 3 clean plates (west wall), sink (east wall). A 7-counter
 * pass-through row on z = 0 divides the islands and is open at both ends; every lane is ≥ 1.05.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory54SpawnPose,
  STORY54_COURSE_ID,
  STORY54_COURSE_TITLE_KO,
  STORY54_CRATE_INGREDIENTS,
  STORY54_FLOOR_RECTS_DEV,
  STORY54_MOVEMENT_BOUNDS_DEV,
  STORY54_PASS_ROW_DEV,
  STORY54_RECIPE_IDS,
  STORY54_ROOM_BOUNDS_DEV,
  STORY54_SOURCE_METADATA,
  STORY54_SPAWN_POSES_DEV,
  STORY54_STATION_HALF_GRID_DEV,
  STORY54_STATION_IDS,
  STORY54_THROW_BOUNDS_DEV,
  STORY54_VIEW_BOUNDS_DEV,
  STORY54_WALKABLE_RECTS_DEV,
  type Story54SpawnPoseDev
} from './Story54KitchenLayout';

export * from './Story54KitchenLayout';

const ROT_NORTH_WALL = 0;
const ROT_SOUTH_WALL = Math.PI;
const ROT_WEST_WALL = Math.PI / 2;
const ROT_EAST_WALL = -Math.PI / 2;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'stand_mixer':
      return 0.86;
    case 'hob':
      return 0.864;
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

const IDS = STORY54_STATION_IDS;

/** North batter island. */
const NORTH_ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.flourCrate, '밀가루 상자', 'ingredient_crate', 'crate', -2.1, -3.5, ROT_NORTH_WALL, {
    defaultCrateIngredientId: 'flour'
  }),
  station(IDS.eggCrate, '달걀 상자', 'ingredient_crate', 'crate', -1.4, -3.5, ROT_NORTH_WALL, {
    defaultCrateIngredientId: 'egg'
  }),
  station(IDS.chocolateCrate, '초콜릿 상자', 'ingredient_crate', 'crate', -0.7, -3.5, ROT_NORTH_WALL, {
    defaultCrateIngredientId: 'chocolate'
  }),
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', 0.7, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', 1.4, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.board1, '초콜릿 도마 1', 'chopping_board', 'chopping_board', -5.6, -2.1, ROT_WEST_WALL),
  station(IDS.board2, '초콜릿 도마 2', 'chopping_board', 'chopping_board', -5.6, -1.4, ROT_WEST_WALL),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.6, -2.1, ROT_EAST_WALL)
];

/** South pan / service island (pans: `hob` + `pan_hob` + `pan` container, as Story 5-2 / rotating island). */
const SOUTH_ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.panHob1, '프라이팬 화구 1', 'hob', 'pan_hob', -1.4, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.panHob2, '프라이팬 화구 2', 'hob', 'pan_hob', -0.7, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(IDS.panHob3, '프라이팬 화구 3', 'hob', 'pan_hob', 0, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'pan_3', kind: 'pan' }
  }),
  station(IDS.serving, '팬케이크 배식대', 'serving_station', 'serving', 1.4, 3.5, ROT_SOUTH_WALL),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 2.1, 3.5, ROT_SOUTH_WALL),
  station(IDS.plate1, '접시대 1', 'counter', 'counter', -5.6, 1.4, ROT_WEST_WALL, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '접시대 2', 'counter', 'counter', -5.6, 2.1, ROT_WEST_WALL, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.plate3, '접시대 3', 'counter', 'counter', -5.6, 2.8, ROT_WEST_WALL, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.sink, '싱크대', 'sink', 'sink', 5.6, 2.1, ROT_EAST_WALL)
];

/** Central pass-through counters between the islands (reachable from both sides). */
const PASS_ROW_STATIONS: readonly Kitchen34StationPlacement[] = STORY54_PASS_ROW_DEV.xs.map((x, index) =>
  station(`s54_pass_${index + 1}`, `가운데 전달대 ${index + 1}`, 'counter', 'counter', x, STORY54_PASS_ROW_DEV.z, ROT_NORTH_WALL)
);

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const STORY54_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...NORTH_ISLAND_STATIONS,
  ...SOUTH_ISLAND_STATIONS,
  ...PASS_ROW_STATIONS
];
/** Alias requested by the Wave 9 integration brief. */
export const STORY54_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = STORY54_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = STORY54_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const STORY54_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = STORY54_STATIONS_DEV.map(stationBox);

const ROOM = STORY54_ROOM_BOUNDS_DEV;
const MOVE = STORY54_MOVEMENT_BOUNDS_DEV;

export const STORY54_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's54_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's54_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's54_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's54_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY54_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY54_STATION_COLLISION_BOXES_DEV,
  ...STORY54_WALL_COLLISION_BOXES_DEV
];
/** Alias requested by the Wave 9 integration brief. */
export const STORY54_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = STORY54_COLLISION_BOXES_DEV;

export function isStory54CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    STORY54_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getStory54CourseSpawnPose(actorId: string): Story54SpawnPoseDev {
  return getStory54SpawnPose(actorId);
}

export const STORY54_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'pan_1',
  'pan_2',
  'pan_3',
  'mixing_bowl_1',
  'mixing_bowl_2'
] as const;

export const STORY54_COURSE_METADATA = {
  courseId: STORY54_COURSE_ID,
  titleKo: STORY54_COURSE_TITLE_KO,
  recipeIds: STORY54_RECIPE_IDS,
  crateIngredients: STORY54_CRATE_INGREDIENTS,
  stations: STORY54_STATIONS_DEV,
  collisionBoxesDev: STORY54_COLLISION_BOXES_DEV,
  floorRectsDev: STORY54_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY54_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY54_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY54_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY54_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY54_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY54_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: 'abyss',
  source: STORY54_SOURCE_METADATA
} as const;
