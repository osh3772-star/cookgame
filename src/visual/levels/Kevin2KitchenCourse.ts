/**
 * Kevin 2 burger & fry kitchen course data: interactive stations, colliders, walkability (two
 * wings + two platforms; the drop between them is the abyss hazard) and spawns, shaped for the
 * Kitchen34 `World4CourseKey` course table. Values are DEV (see the layout module).
 *
 * West wing: 5 crates on the west wall, 2 pan hobs (north), chopping board + trash (south), a
 * 2-counter work island. East wing: 2 deep fryers + serving (north), 3 clean plates, plate return
 * and sink on the east wall, potato / chicken crates + chopping board (south), a 2-counter work
 * island. Every lane is ≥ 1.05 wide.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getKevin2SpawnPose,
  KEVIN2_COURSE_ID,
  KEVIN2_COURSE_TITLE_KO,
  KEVIN2_CRATE_INGREDIENTS,
  KEVIN2_DROP_RECT_DEV,
  KEVIN2_FLOOR_RECTS_DEV,
  KEVIN2_MOVEMENT_BOUNDS_DEV,
  KEVIN2_OFF_FLOOR_HAZARD,
  KEVIN2_RECIPE_IDS,
  KEVIN2_ROOM_BOUNDS_DEV,
  KEVIN2_SOURCE_METADATA,
  KEVIN2_SPAWN_POSES_DEV,
  KEVIN2_STATION_HALF_GRID_DEV,
  KEVIN2_STATION_IDS,
  KEVIN2_THROW_BOUNDS_DEV,
  KEVIN2_VIEW_BOUNDS_DEV,
  KEVIN2_WALKABLE_RECTS_DEV,
  type Kevin2SpawnPoseDev
} from './Kevin2KitchenLayout';

export * from './Kevin2KitchenLayout';

const ROT_NORTH_WALL = 0;
const ROT_SOUTH_WALL = Math.PI;
const ROT_WEST_WALL = Math.PI / 2;
const ROT_EAST_WALL = -Math.PI / 2;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'deep_fryer':
      return 0.827;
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

const IDS = KEVIN2_STATION_IDS;

const crate = (
  stationId: string,
  labelKo: string,
  ingredientId: string,
  x: number,
  z: number,
  rotationY: number
): Kitchen34StationPlacement =>
  station(stationId, labelKo, 'ingredient_crate', 'crate', x, z, rotationY, { defaultCrateIngredientId: ingredientId });

/** West burger wing (pans: `hob` + `pan_hob` + `pan`). */
const WEST_WING_STATIONS: readonly Kitchen34StationPlacement[] = [
  crate(IDS.bunCrate, '버거 번 상자', 'burger_bun', -5.6, -2.8, ROT_WEST_WALL),
  crate(IDS.beefCrate, '소고기 상자', 'beef', -5.6, -2.1, ROT_WEST_WALL),
  crate(IDS.cheeseCrate, '치즈 상자', 'cheese', -5.6, -1.4, ROT_WEST_WALL),
  crate(IDS.lettuceCrate, '양상추 상자', 'lettuce', -5.6, -0.7, ROT_WEST_WALL),
  crate(IDS.tomatoCrate, '토마토 상자', 'tomato', -5.6, 0, ROT_WEST_WALL),
  station(IDS.panHob1, '프라이팬 화구 1', 'hob', 'pan_hob', -3.5, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.panHob2, '프라이팬 화구 2', 'hob', 'pan_hob', -2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -3.5, 3.5, ROT_SOUTH_WALL),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', -2.8, 3.5, ROT_SOUTH_WALL),
  station(IDS.westIsland1, '서쪽 작업 섬 1', 'counter', 'counter', -3.5, 0, ROT_NORTH_WALL),
  station(IDS.westIsland2, '서쪽 작업 섬 2', 'counter', 'counter', -2.8, 0, ROT_NORTH_WALL)
];

/** East fry / serve / wash wing (fryers: `deep_fryer` + `deep_fryer` + `fry_basket`, as Story 4-4). */
const EAST_WING_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.fryer1, '튀김기 1', 'deep_fryer', 'deep_fryer', 2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'fry_basket_1', kind: 'fry_basket' }
  }),
  station(IDS.fryer2, '튀김기 2', 'deep_fryer', 'deep_fryer', 3.5, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'fry_basket_2', kind: 'fry_basket' }
  }),
  station(IDS.serving, '배식대', 'serving_station', 'serving', 4.9, -3.5, ROT_NORTH_WALL),
  station(IDS.plate1, '접시대 1', 'counter', 'counter', 5.6, -2.1, ROT_EAST_WALL, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '접시대 2', 'counter', 'counter', 5.6, -1.4, ROT_EAST_WALL, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.plate3, '접시대 3', 'counter', 'counter', 5.6, -0.7, ROT_EAST_WALL, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.plateReturn, '접시 반환대', 'return_station', 'return', 5.6, 0.7, ROT_EAST_WALL),
  station(IDS.sink, '싱크대', 'sink', 'sink', 5.6, 2.1, ROT_EAST_WALL),
  crate(IDS.potatoCrate, '감자 상자', 'potato', 2.1, 3.5, ROT_SOUTH_WALL),
  crate(IDS.chickenCrate, '닭고기 상자', 'chicken', 2.8, 3.5, ROT_SOUTH_WALL),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', 3.5, 3.5, ROT_SOUTH_WALL),
  station(IDS.eastIsland1, '동쪽 작업 섬 1', 'counter', 'counter', 2.8, 0, ROT_NORTH_WALL),
  station(IDS.eastIsland2, '동쪽 작업 섬 2', 'counter', 'counter', 3.5, 0, ROT_NORTH_WALL)
];

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const KEVIN2_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...WEST_WING_STATIONS,
  ...EAST_WING_STATIONS
];
/** Alias matching the Wave 9 integration naming. */
export const KEVIN2_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = KEVIN2_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = KEVIN2_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const KEVIN2_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = KEVIN2_STATIONS_DEV.map(stationBox);

const ROOM = KEVIN2_ROOM_BOUNDS_DEV;
const MOVE = KEVIN2_MOVEMENT_BOUNDS_DEV;

export const KEVIN2_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'k2_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k2_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'k2_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'k2_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

/** Station + outer wall colliders (the drop is an off-floor hazard, not a wall). */
export const KEVIN2_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...KEVIN2_STATION_COLLISION_BOXES_DEV,
  ...KEVIN2_WALL_COLLISION_BOXES_DEV
];
/** Alias matching the Wave 9 integration naming. */
export const KEVIN2_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = KEVIN2_COLLISION_BOXES_DEV;

/** Chef centre on a wing or a platform; anything else over the drop is the abyss. */
export function isKevin2CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    KEVIN2_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getKevin2CourseSpawnPose(actorId: string): Kevin2SpawnPoseDev {
  return getKevin2SpawnPose(actorId);
}

export const KEVIN2_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'pan_1',
  'pan_2',
  'fry_basket_1',
  'fry_basket_2'
] as const;

export const KEVIN2_COURSE_METADATA = {
  courseId: KEVIN2_COURSE_ID,
  titleKo: KEVIN2_COURSE_TITLE_KO,
  recipeIds: KEVIN2_RECIPE_IDS,
  crateIngredients: KEVIN2_CRATE_INGREDIENTS,
  stations: KEVIN2_STATIONS_DEV,
  collisionBoxesDev: KEVIN2_COLLISION_BOXES_DEV,
  floorRectsDev: KEVIN2_FLOOR_RECTS_DEV,
  walkableRectsDev: KEVIN2_WALKABLE_RECTS_DEV,
  dropRectDev: KEVIN2_DROP_RECT_DEV,
  movementBoundsDev: KEVIN2_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: KEVIN2_THROW_BOUNDS_DEV,
  viewBoundsDev: KEVIN2_VIEW_BOUNDS_DEV,
  spawnPosesDev: KEVIN2_SPAWN_POSES_DEV,
  initialContainerIdsDev: KEVIN2_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: KEVIN2_OFF_FLOOR_HAZARD,
  source: KEVIN2_SOURCE_METADATA
} as const;
