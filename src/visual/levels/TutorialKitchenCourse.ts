/**
 * Tutorial (Onion King's castle intro kitchen) course data: interactive stations, colliders,
 * walkability and spawns, shaped for the Kitchen34 `World4CourseKey` course table. Values are DEV
 * (see the layout module).
 *
 * North wall: lettuce / tomato crates, 2 prep counters, 2 chopping boards. South wall: 3 clean
 * plates, serving, plate return. East wall: trash and sink. Centre: a 3-counter prep island open on
 * every side. Every lane is ≥ 1.4 wide and the hall is one connected floor.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getTutorialSpawnPose,
  TUTORIAL_COURSE_ID,
  TUTORIAL_COURSE_TITLE_KO,
  TUTORIAL_CRATE_INGREDIENTS,
  TUTORIAL_FLOOR_RECTS_DEV,
  TUTORIAL_MOVEMENT_BOUNDS_DEV,
  TUTORIAL_OFF_FLOOR_HAZARD,
  TUTORIAL_PREP_ISLAND_DEV,
  TUTORIAL_RECIPE_IDS,
  TUTORIAL_ROOM_BOUNDS_DEV,
  TUTORIAL_SOURCE_METADATA,
  TUTORIAL_SPAWN_POSES_DEV,
  TUTORIAL_STATION_HALF_GRID_DEV,
  TUTORIAL_STATION_IDS,
  TUTORIAL_THROW_BOUNDS_DEV,
  TUTORIAL_VIEW_BOUNDS_DEV,
  TUTORIAL_WALKABLE_RECTS_DEV,
  type TutorialSpawnPoseDev
} from './TutorialKitchenLayout';

export * from './TutorialKitchenLayout';

const ROT_NORTH_WALL = 0;
const ROT_SOUTH_WALL = Math.PI;
const ROT_EAST_WALL = -Math.PI / 2;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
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

const IDS = TUTORIAL_STATION_IDS;

/** North wall: ingredients and chopping. */
const NORTH_WALL_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.lettuceCrate, '양상추 상자', 'ingredient_crate', 'crate', -2.1, -3.5, ROT_NORTH_WALL, {
    defaultCrateIngredientId: 'lettuce'
  }),
  station(IDS.tomatoCrate, '토마토 상자', 'ingredient_crate', 'crate', -1.4, -3.5, ROT_NORTH_WALL, {
    defaultCrateIngredientId: 'tomato'
  }),
  station(IDS.northPrep1, '손질 작업대 1', 'counter', 'counter', -0.7, -3.5, ROT_NORTH_WALL),
  station(IDS.northPrep2, '손질 작업대 2', 'counter', 'counter', 0, -3.5, ROT_NORTH_WALL),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', 0.7, -3.5, ROT_NORTH_WALL),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', 1.4, -3.5, ROT_NORTH_WALL)
];

/** South wall: plates and service. */
const SOUTH_WALL_STATIONS: readonly Kitchen34StationPlacement[] = [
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

/** East wall: trash and washing. */
const EAST_WALL_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.6, -1.4, ROT_EAST_WALL),
  station(IDS.sink, '싱크대', 'sink', 'sink', 5.6, 1.4, ROT_EAST_WALL)
];

/** Central prep island (open on every side). */
const PREP_ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = TUTORIAL_PREP_ISLAND_DEV.xs.map((x, index) =>
  station(`tut_prep_island_${index + 1}`, `가운데 작업대 ${index + 1}`, 'counter', 'counter', x, TUTORIAL_PREP_ISLAND_DEV.z, ROT_NORTH_WALL)
);

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const TUTORIAL_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...NORTH_WALL_STATIONS,
  ...SOUTH_WALL_STATIONS,
  ...EAST_WALL_STATIONS,
  ...PREP_ISLAND_STATIONS
];
/** Alias matching the Wave 9 integration naming. */
export const TUTORIAL_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = TUTORIAL_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = TUTORIAL_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const TUTORIAL_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = TUTORIAL_STATIONS_DEV.map(stationBox);

const ROOM = TUTORIAL_ROOM_BOUNDS_DEV;
const MOVE = TUTORIAL_MOVEMENT_BOUNDS_DEV;

export const TUTORIAL_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'tut_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'tut_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'tut_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'tut_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const TUTORIAL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...TUTORIAL_STATION_COLLISION_BOXES_DEV,
  ...TUTORIAL_WALL_COLLISION_BOXES_DEV
];
/** Alias matching the Wave 9 integration naming. */
export const TUTORIAL_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = TUTORIAL_COLLISION_BOXES_DEV;

export function isTutorialCourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    TUTORIAL_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getTutorialCourseSpawnPose(actorId: string): TutorialSpawnPoseDev {
  return getTutorialSpawnPose(actorId);
}

export const TUTORIAL_INITIAL_CONTAINER_IDS_DEV = ['plate_1', 'plate_2', 'plate_3'] as const;

export const TUTORIAL_COURSE_METADATA = {
  courseId: TUTORIAL_COURSE_ID,
  titleKo: TUTORIAL_COURSE_TITLE_KO,
  recipeIds: TUTORIAL_RECIPE_IDS,
  crateIngredients: TUTORIAL_CRATE_INGREDIENTS,
  stations: TUTORIAL_STATIONS_DEV,
  collisionBoxesDev: TUTORIAL_COLLISION_BOXES_DEV,
  floorRectsDev: TUTORIAL_FLOOR_RECTS_DEV,
  walkableRectsDev: TUTORIAL_WALKABLE_RECTS_DEV,
  movementBoundsDev: TUTORIAL_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: TUTORIAL_THROW_BOUNDS_DEV,
  viewBoundsDev: TUTORIAL_VIEW_BOUNDS_DEV,
  spawnPosesDev: TUTORIAL_SPAWN_POSES_DEV,
  initialContainerIdsDev: TUTORIAL_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: TUTORIAL_OFF_FLOOR_HAZARD,
  source: TUTORIAL_SOURCE_METADATA
} as const;
