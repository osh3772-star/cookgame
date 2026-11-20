/**
 * Story 5-5 pasta & sushi kitchen course data: interactive stations, colliders, walkability (two
 * decks + two bridges; the swamp water between them is the water hazard) and spawns, shaped for
 * the Kitchen34 `World4CourseKey` course table. Values are DEV (see the layout module).
 *
 * West deck: 8 crates on the west wall, 2 pot hobs (north), 2 chopping boards + trash (south), a
 * 2-counter work island. East deck: 2 pan hobs + serving (north), 3 clean plates, plate return and
 * sink on the east wall, a 2-counter work island. Every lane is ≥ 1.05 wide.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory55SpawnPose,
  STORY55_COURSE_ID,
  STORY55_COURSE_TITLE_KO,
  STORY55_CRATE_INGREDIENTS,
  STORY55_FLOOR_RECTS_DEV,
  STORY55_MOVEMENT_BOUNDS_DEV,
  STORY55_OFF_FLOOR_HAZARD,
  STORY55_RECIPE_IDS,
  STORY55_ROOM_BOUNDS_DEV,
  STORY55_SOURCE_METADATA,
  STORY55_SPAWN_POSES_DEV,
  STORY55_STATION_HALF_GRID_DEV,
  STORY55_STATION_IDS,
  STORY55_THROW_BOUNDS_DEV,
  STORY55_VIEW_BOUNDS_DEV,
  STORY55_WALKABLE_RECTS_DEV,
  STORY55_WATER_RECT_DEV,
  type Story55SpawnPoseDev
} from './Story55KitchenLayout';

export * from './Story55KitchenLayout';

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

const IDS = STORY55_STATION_IDS;

const crate = (stationId: string, labelKo: string, ingredientId: string, z: number): Kitchen34StationPlacement =>
  station(stationId, labelKo, 'ingredient_crate', 'crate', -5.6, z, ROT_WEST_WALL, {
    defaultCrateIngredientId: ingredientId
  });

/** West prep / boil deck. */
const WEST_DECK_STATIONS: readonly Kitchen34StationPlacement[] = [
  crate(IDS.pastaCrate, '파스타 상자', 'pasta', -2.8),
  crate(IDS.riceCrate, '쌀 상자', 'rice', -2.1),
  crate(IDS.noriCrate, '김 상자', 'nori', -1.4),
  crate(IDS.tomatoCrate, '토마토 상자', 'tomato', -0.7),
  crate(IDS.beefCrate, '소고기 상자', 'beef', 0),
  crate(IDS.cucumberCrate, '오이 상자', 'cucumber', 0.7),
  crate(IDS.fishCrate, '생선 상자', 'fish', 1.4),
  crate(IDS.shrimpCrate, '새우 상자', 'shrimp', 2.1),
  station(IDS.potHob1, '냄비 화구 1 (파스타·밥)', 'hob', 'hob', -3.5, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(IDS.potHob2, '냄비 화구 2 (파스타·밥)', 'hob', 'hob', -2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -3.5, 3.5, ROT_SOUTH_WALL),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', -2.8, 3.5, ROT_SOUTH_WALL),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', -2.1, 3.5, ROT_SOUTH_WALL),
  station(IDS.westIsland1, '서쪽 작업 섬 1', 'counter', 'counter', -3.5, 0, ROT_NORTH_WALL),
  station(IDS.westIsland2, '서쪽 작업 섬 2', 'counter', 'counter', -2.8, 0, ROT_NORTH_WALL)
];

/** East pan / serve / wash deck (pans: `hob` + `pan_hob` + `pan`, as Story 5-2 / 5-4). */
const EAST_DECK_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.panHob1, '프라이팬 화구 1', 'hob', 'pan_hob', 2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(IDS.panHob2, '프라이팬 화구 2', 'hob', 'pan_hob', 3.5, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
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
  station(IDS.eastIsland1, '동쪽 작업 섬 1', 'counter', 'counter', 2.8, 0, ROT_NORTH_WALL),
  station(IDS.eastIsland2, '동쪽 작업 섬 2', 'counter', 'counter', 3.5, 0, ROT_NORTH_WALL)
];

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const STORY55_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...WEST_DECK_STATIONS,
  ...EAST_DECK_STATIONS
];
/** Alias matching the Wave 9 integration naming. */
export const STORY55_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = STORY55_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = STORY55_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const STORY55_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = STORY55_STATIONS_DEV.map(stationBox);

const ROOM = STORY55_ROOM_BOUNDS_DEV;
const MOVE = STORY55_MOVEMENT_BOUNDS_DEV;

export const STORY55_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's55_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's55_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's55_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's55_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

/** Station + outer wall colliders (the water is an off-floor hazard, not a wall). */
export const STORY55_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY55_STATION_COLLISION_BOXES_DEV,
  ...STORY55_WALL_COLLISION_BOXES_DEV
];
/** Alias matching the Wave 9 integration naming. */
export const STORY55_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = STORY55_COLLISION_BOXES_DEV;

/** Chef centre on a deck or a bridge; anything else over the swamp is water. */
export function isStory55CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    STORY55_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getStory55CourseSpawnPose(actorId: string): Story55SpawnPoseDev {
  return getStory55SpawnPose(actorId);
}

export const STORY55_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'pot_1',
  'pot_2',
  'pan_1',
  'pan_2'
] as const;

export const STORY55_COURSE_METADATA = {
  courseId: STORY55_COURSE_ID,
  titleKo: STORY55_COURSE_TITLE_KO,
  recipeIds: STORY55_RECIPE_IDS,
  crateIngredients: STORY55_CRATE_INGREDIENTS,
  stations: STORY55_STATIONS_DEV,
  collisionBoxesDev: STORY55_COLLISION_BOXES_DEV,
  floorRectsDev: STORY55_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY55_WALKABLE_RECTS_DEV,
  waterRectDev: STORY55_WATER_RECT_DEV,
  movementBoundsDev: STORY55_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY55_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY55_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY55_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY55_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: STORY55_OFF_FLOOR_HAZARD,
  source: STORY55_SOURCE_METADATA
} as const;
