/**
 * Story 5-6 World 5 finale kitchen course data: interactive stations, colliders, walkability and
 * spawns, shaped for the Kitchen34 `World4CourseKey` course table. Values are DEV (see the layout).
 *
 * North wall: west 2 ovens + 2 chopping boards, east rice pot hob + 2 pan hobs. West wall: pizza
 * crates (dough / tomato / cheese / pepperoni / chicken). East wall: tortilla / rice / beef crates,
 * trash, sink. South wall: 3 clean plates, serving, plate return. A 7-counter central island row on
 * z = 0 is open at both ends; every lane is ≥ 1.05 wide.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory56SpawnPose,
  STORY56_COURSE_ID,
  STORY56_COURSE_TITLE_KO,
  STORY56_CRATE_INGREDIENTS,
  STORY56_FLOOR_RECTS_DEV,
  STORY56_ISLAND_ROW_DEV,
  STORY56_MOVEMENT_BOUNDS_DEV,
  STORY56_OFF_FLOOR_HAZARD,
  STORY56_RECIPE_IDS,
  STORY56_ROOM_BOUNDS_DEV,
  STORY56_SOURCE_METADATA,
  STORY56_SPAWN_POSES_DEV,
  STORY56_STATION_HALF_GRID_DEV,
  STORY56_STATION_IDS,
  STORY56_THROW_BOUNDS_DEV,
  STORY56_VIEW_BOUNDS_DEV,
  STORY56_WALKABLE_RECTS_DEV,
  type Story56SpawnPoseDev
} from './Story56KitchenLayout';

export * from './Story56KitchenLayout';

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

const IDS = STORY56_STATION_IDS;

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
  crate(IDS.pepperoniCrate, '페퍼로니 상자', 'pepperoni', -5.6, 0, ROT_WEST_WALL),
  crate(IDS.chickenCrate, '닭고기 상자', 'chicken', -5.6, 0.7, ROT_WEST_WALL)
];

/** East burrito wing (pans: `hob` + `pan_hob` + `pan`, as Story 5-2 / 5-4). */
const EAST_WING_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.potHob, '밥 냄비 화구', 'hob', 'hob', 1.4, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.panHob1, '프라이팬 화구 1', 'hob', 'pan_hob', 2.1, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.panHob2, '프라이팬 화구 2', 'hob', 'pan_hob', 2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  crate(IDS.tortillaCrate, '토르티야 상자', 'tortilla', 5.6, -2.1, ROT_EAST_WALL),
  crate(IDS.riceCrate, '쌀 상자', 'rice', 5.6, -1.4, ROT_EAST_WALL),
  crate(IDS.beefCrate, '소고기 상자', 'beef', 5.6, -0.7, ROT_EAST_WALL),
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
const ISLAND_STATIONS: readonly Kitchen34StationPlacement[] = STORY56_ISLAND_ROW_DEV.xs.map((x, index) =>
  station(`s56_island_${index + 1}`, `가운데 전달대 ${index + 1}`, 'counter', 'counter', x, STORY56_ISLAND_ROW_DEV.z, ROT_NORTH_WALL)
);

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const STORY56_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...WEST_WING_STATIONS,
  ...EAST_WING_STATIONS,
  ...SERVICE_STATIONS,
  ...ISLAND_STATIONS
];
/** Alias matching the Wave 9 integration naming. */
export const STORY56_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = STORY56_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = STORY56_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const STORY56_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = STORY56_STATIONS_DEV.map(stationBox);

const ROOM = STORY56_ROOM_BOUNDS_DEV;
const MOVE = STORY56_MOVEMENT_BOUNDS_DEV;

export const STORY56_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's56_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's56_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's56_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's56_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const STORY56_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY56_STATION_COLLISION_BOXES_DEV,
  ...STORY56_WALL_COLLISION_BOXES_DEV
];
/** Alias matching the Wave 9 integration naming. */
export const STORY56_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = STORY56_COLLISION_BOXES_DEV;

export function isStory56CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    STORY56_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getStory56CourseSpawnPose(actorId: string): Story56SpawnPoseDev {
  return getStory56SpawnPose(actorId);
}

export const STORY56_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'pot_1',
  'pan_1',
  'pan_2'
] as const;

export const STORY56_COURSE_METADATA = {
  courseId: STORY56_COURSE_ID,
  titleKo: STORY56_COURSE_TITLE_KO,
  recipeIds: STORY56_RECIPE_IDS,
  crateIngredients: STORY56_CRATE_INGREDIENTS,
  stations: STORY56_STATIONS_DEV,
  collisionBoxesDev: STORY56_COLLISION_BOXES_DEV,
  floorRectsDev: STORY56_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY56_WALKABLE_RECTS_DEV,
  movementBoundsDev: STORY56_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY56_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY56_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY56_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY56_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: STORY56_OFF_FLOOR_HAZARD,
  source: STORY56_SOURCE_METADATA
} as const;
