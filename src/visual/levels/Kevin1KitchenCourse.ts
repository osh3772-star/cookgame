/**
 * Kevin 1 sashimi & sushi kitchen course data: interactive stations, colliders, walkability and
 * spawns, shaped for the Kitchen34 `World4CourseKey` course table. Values are DEV (see the layout).
 *
 * North wall: west 2 rice pot hobs, east 3 chopping boards. West wall: rice / nori / cucumber
 * crates. East wall: fish / shrimp crates, trash, sink. South wall: 3 clean plates, serving, plate
 * return. A 7-counter central prep island on z = 0 is open at both ends; every lane is ≥ 1.05.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getKevin1SpawnPose,
  KEVIN1_COURSE_ID,
  KEVIN1_COURSE_TITLE_KO,
  KEVIN1_CRATE_INGREDIENTS,
  KEVIN1_FLOOR_RECTS_DEV,
  KEVIN1_ISLAND_ROW_DEV,
  KEVIN1_MOVEMENT_BOUNDS_DEV,
  KEVIN1_OFF_FLOOR_HAZARD,
  KEVIN1_RECIPE_IDS,
  KEVIN1_ROOM_BOUNDS_DEV,
  KEVIN1_SOURCE_METADATA,
  KEVIN1_SPAWN_POSES_DEV,
  KEVIN1_STATION_HALF_GRID_DEV,
  KEVIN1_STATION_IDS,
  KEVIN1_THROW_BOUNDS_DEV,
  KEVIN1_VIEW_BOUNDS_DEV,
  KEVIN1_WALKABLE_RECTS_DEV,
  type Kevin1SpawnPoseDev
} from './Kevin1KitchenLayout';

export * from './Kevin1KitchenLayout';

const ROT_NORTH_WALL = 0;
const ROT_SOUTH_WALL = Math.PI;
const ROT_WEST_WALL = Math.PI / 2;
const ROT_EAST_WALL = -Math.PI / 2;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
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

const IDS = KEVIN1_STATION_IDS;

const crate = (
  stationId: string,
  labelKo: string,
  ingredientId: string,
  x: number,
  z: number,
  rotationY: number
): Kitchen34StationPlacement =>
  station(stationId, labelKo, 'ingredient_crate', 'crate', x, z, rotationY, { defaultCrateIngredientId: ingredientId });

/** West rice wing (pots: `hob` + `hob` + `pot`). */
const WEST_WING_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.potHob1, '밥 냄비 화구 1', 'hob', 'hob', -2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.potHob2, '밥 냄비 화구 2', 'hob', 'hob', -2.1, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  crate(IDS.riceCrate, '쌀 상자', 'rice', -5.6, -2.1, ROT_WEST_WALL),
  crate(IDS.noriCrate, '김 상자', 'nori', -5.6, -1.4, ROT_WEST_WALL),
  crate(IDS.cucumberCrate, '오이 상자', 'cucumber', -5.6, -0.7, ROT_WEST_WALL)
];

/** East fish wing. */
const EAST_WING_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', 0.7, -3.5, ROT_NORTH_WALL),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', 1.4, -3.5, ROT_NORTH_WALL),
  station(IDS.board3, '도마 3', 'chopping_board', 'chopping_board', 2.1, -3.5, ROT_NORTH_WALL),
  crate(IDS.fishCrate, '생선 상자', 'fish', 5.6, -2.1, ROT_EAST_WALL),
  crate(IDS.shrimpCrate, '새우 상자', 'shrimp', 5.6, -1.4, ROT_EAST_WALL),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.6, 0.7, ROT_EAST_WALL),
  station(IDS.sink, '싱크대', 'sink', 'sink', 5.6, 2.1, ROT_EAST_WALL)
];

/** South service wall. */
const SERVICE_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.plate1, '접시대 1', 'counter', 'counter', -1.4, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '접시대 2', 'counter', 'counter', -0.7, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.plate3, '접시대 3', 'counter', 'counter', 0, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.serving, '배식대', 'serving_station', 'serving', 0.7, 3.5, ROT_SOUTH_WALL),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 1.4, 3.5, ROT_SOUTH_WALL)
];

/** Central prep island counters (reachable from both sides, open at both ends). */
const ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = KEVIN1_ISLAND_ROW_DEV.xs.map((x, index) =>
  station(`k1_island_${index + 1}`, `가운데 손질대 ${index + 1}`, 'counter', 'counter', x, KEVIN1_ISLAND_ROW_DEV.z, ROT_NORTH_WALL)
);

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const KEVIN1_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...WEST_WING_STATIONS,
  ...EAST_WING_STATIONS,
  ...SERVICE_STATIONS,
  ...ISLAND_STATIONS
];
/** Alias matching the Wave 9 integration naming. */
export const KEVIN1_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = KEVIN1_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = KEVIN1_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const KEVIN1_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = KEVIN1_STATIONS_DEV.map(stationBox);

const ROOM = KEVIN1_ROOM_BOUNDS_DEV;
const MOVE = KEVIN1_MOVEMENT_BOUNDS_DEV;

export const KEVIN1_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'k1_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k1_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k1_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'k1_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const KEVIN1_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...KEVIN1_STATION_COLLISION_BOXES_DEV,
  ...KEVIN1_WALL_COLLISION_BOXES_DEV
];
/** Alias matching the Wave 9 integration naming. */
export const KEVIN1_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = KEVIN1_COLLISION_BOXES_DEV;

export function isKevin1CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    KEVIN1_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getKevin1CourseSpawnPose(actorId: string): Kevin1SpawnPoseDev {
  return getKevin1SpawnPose(actorId);
}

export const KEVIN1_INITIAL_CONTAINER_IDS_DEV = ['plate_1', 'plate_2', 'plate_3', 'pot_1', 'pot_2'] as const;

export const KEVIN1_COURSE_METADATA = {
  courseId: KEVIN1_COURSE_ID,
  titleKo: KEVIN1_COURSE_TITLE_KO,
  recipeIds: KEVIN1_RECIPE_IDS,
  crateIngredients: KEVIN1_CRATE_INGREDIENTS,
  stations: KEVIN1_STATIONS_DEV,
  collisionBoxesDev: KEVIN1_COLLISION_BOXES_DEV,
  floorRectsDev: KEVIN1_FLOOR_RECTS_DEV,
  walkableRectsDev: KEVIN1_WALKABLE_RECTS_DEV,
  movementBoundsDev: KEVIN1_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: KEVIN1_THROW_BOUNDS_DEV,
  viewBoundsDev: KEVIN1_VIEW_BOUNDS_DEV,
  spawnPosesDev: KEVIN1_SPAWN_POSES_DEV,
  initialContainerIdsDev: KEVIN1_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: KEVIN1_OFF_FLOOR_HAZARD,
  source: KEVIN1_SOURCE_METADATA
} as const;
