/**
 * Kevin 3 pasta & pizza express kitchen course data: interactive stations, colliders, walkability
 * and spawns, shaped for the Kitchen34 `World4CourseKey` course table. Values are DEV (see the
 * layout module).
 *
 * North wall: west 2 ovens + 2 chopping boards, east 2 pot hobs + 2 pan hobs. West wall: dough /
 * tomato / cheese / pepperoni crates. East wall: pasta / fish / shrimp crates, trash, sink. South
 * wall: 3 clean plates, serving, plate return. A 7-counter central island row on z = 0 is open at
 * both ends; every lane is ≥ 1.05 wide.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getKevin3SpawnPose,
  KEVIN3_COURSE_ID,
  KEVIN3_COURSE_TITLE_KO,
  KEVIN3_CRATE_INGREDIENTS,
  KEVIN3_FLOOR_RECTS_DEV,
  KEVIN3_ISLAND_ROW_DEV,
  KEVIN3_MOVEMENT_BOUNDS_DEV,
  KEVIN3_OFF_FLOOR_HAZARD,
  KEVIN3_RECIPE_IDS,
  KEVIN3_ROOM_BOUNDS_DEV,
  KEVIN3_SOURCE_METADATA,
  KEVIN3_SPAWN_POSES_DEV,
  KEVIN3_STATION_HALF_GRID_DEV,
  KEVIN3_STATION_IDS,
  KEVIN3_THROW_BOUNDS_DEV,
  KEVIN3_VIEW_BOUNDS_DEV,
  KEVIN3_WALKABLE_RECTS_DEV,
  type Kevin3SpawnPoseDev
} from './Kevin3KitchenLayout';

export * from './Kevin3KitchenLayout';

const ROT_NORTH_WALL = 0;
const ROT_SOUTH_WALL = Math.PI;
const ROT_WEST_WALL = Math.PI / 2;
const ROT_EAST_WALL = -Math.PI / 2;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'oven':
      return 0.82;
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

const IDS = KEVIN3_STATION_IDS;

const crate = (
  stationId: string,
  labelKo: string,
  ingredientId: string,
  x: number,
  z: number,
  rotationY: number
): Kitchen34StationPlacement =>
  station(stationId, labelKo, 'ingredient_crate', 'crate', x, z, rotationY, { defaultCrateIngredientId: ingredientId });

/** West pizza wing. */
const WEST_WING_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.oven1, '피자 오븐 1', 'oven', 'oven', -3.5, -3.5, ROT_NORTH_WALL),
  station(IDS.oven2, '피자 오븐 2', 'oven', 'oven', -2.8, -3.5, ROT_NORTH_WALL),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -2.1, -3.5, ROT_NORTH_WALL),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', -1.4, -3.5, ROT_NORTH_WALL),
  crate(IDS.doughCrate, '피자 도우 상자', 'pizza_dough', -5.6, -2.1, ROT_WEST_WALL),
  crate(IDS.tomatoCrate, '토마토 상자', 'tomato', -5.6, -1.4, ROT_WEST_WALL),
  crate(IDS.cheeseCrate, '치즈 상자', 'cheese', -5.6, -0.7, ROT_WEST_WALL),
  crate(IDS.pepperoniCrate, '페퍼로니 상자', 'pepperoni', -5.6, 0, ROT_WEST_WALL)
];

/** East pasta wing (pots: `hob` + `hob` + `pot`; pans: `hob` + `pan_hob` + `pan`). */
const EAST_WING_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.potHob1, '파스타 냄비 화구 1', 'hob', 'hob', 1.4, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.potHob2, '파스타 냄비 화구 2', 'hob', 'hob', 2.1, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  station(IDS.panHob1, '프라이팬 화구 1', 'hob', 'pan_hob', 2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.panHob2, '프라이팬 화구 2', 'hob', 'pan_hob', 3.5, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  crate(IDS.pastaCrate, '파스타 상자', 'pasta', 5.6, -2.1, ROT_EAST_WALL),
  crate(IDS.fishCrate, '생선 상자', 'fish', 5.6, -1.4, ROT_EAST_WALL),
  crate(IDS.shrimpCrate, '새우 상자', 'shrimp', 5.6, -0.7, ROT_EAST_WALL),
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

/** Central pass-through island counters (reachable from both sides, open at both ends). */
const ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = KEVIN3_ISLAND_ROW_DEV.xs.map((x, index) =>
  station(`k3_island_${index + 1}`, `가운데 전달대 ${index + 1}`, 'counter', 'counter', x, KEVIN3_ISLAND_ROW_DEV.z, ROT_NORTH_WALL)
);

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const KEVIN3_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...WEST_WING_STATIONS,
  ...EAST_WING_STATIONS,
  ...SERVICE_STATIONS,
  ...ISLAND_STATIONS
];
/** Alias matching the Wave 9 integration naming. */
export const KEVIN3_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = KEVIN3_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = KEVIN3_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const KEVIN3_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = KEVIN3_STATIONS_DEV.map(stationBox);

const ROOM = KEVIN3_ROOM_BOUNDS_DEV;
const MOVE = KEVIN3_MOVEMENT_BOUNDS_DEV;

export const KEVIN3_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'k3_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k3_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k3_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'k3_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const KEVIN3_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...KEVIN3_STATION_COLLISION_BOXES_DEV,
  ...KEVIN3_WALL_COLLISION_BOXES_DEV
];
/** Alias matching the Wave 9 integration naming. */
export const KEVIN3_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = KEVIN3_COLLISION_BOXES_DEV;

export function isKevin3CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    KEVIN3_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getKevin3CourseSpawnPose(actorId: string): Kevin3SpawnPoseDev {
  return getKevin3SpawnPose(actorId);
}

export const KEVIN3_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'pot_1',
  'pot_2',
  'pan_1',
  'pan_2'
] as const;

export const KEVIN3_COURSE_METADATA = {
  courseId: KEVIN3_COURSE_ID,
  titleKo: KEVIN3_COURSE_TITLE_KO,
  recipeIds: KEVIN3_RECIPE_IDS,
  crateIngredients: KEVIN3_CRATE_INGREDIENTS,
  stations: KEVIN3_STATIONS_DEV,
  collisionBoxesDev: KEVIN3_COLLISION_BOXES_DEV,
  floorRectsDev: KEVIN3_FLOOR_RECTS_DEV,
  walkableRectsDev: KEVIN3_WALKABLE_RECTS_DEV,
  movementBoundsDev: KEVIN3_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: KEVIN3_THROW_BOUNDS_DEV,
  viewBoundsDev: KEVIN3_VIEW_BOUNDS_DEV,
  spawnPosesDev: KEVIN3_SPAWN_POSES_DEV,
  initialContainerIdsDev: KEVIN3_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: KEVIN3_OFF_FLOOR_HAZARD,
  source: KEVIN3_SOURCE_METADATA
} as const;
