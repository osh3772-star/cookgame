/**
 * Story 5-3 steamed dumpling kitchen course data: interactive stations, colliders, walkability
 * (two zones + two walkways; the drop between them is the abyss hazard) and spawns, shaped for the
 * Kitchen34 `World4CourseKey` course table. Values are DEV (see the layout module).
 *
 * West zone: 5 crates on the west wall, 2 stand mixers (north), 2 chopping boards + trash (south),
 * a 2-counter work island. East zone: 2 bamboo steamers + serving (north), 3 clean plates, plate
 * return and sink on the east wall, a 2-counter work island. Every lane is ≥ 1.05 wide.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory53SpawnPose,
  STORY53_COURSE_ID,
  STORY53_COURSE_TITLE_KO,
  STORY53_CRATE_INGREDIENTS,
  STORY53_DROP_RECT_DEV,
  STORY53_FLOOR_RECTS_DEV,
  STORY53_MOVEMENT_BOUNDS_DEV,
  STORY53_RECIPE_IDS,
  STORY53_ROOM_BOUNDS_DEV,
  STORY53_SOURCE_METADATA,
  STORY53_SPAWN_POSES_DEV,
  STORY53_STATION_HALF_GRID_DEV,
  STORY53_STATION_IDS,
  STORY53_THROW_BOUNDS_DEV,
  STORY53_VIEW_BOUNDS_DEV,
  STORY53_WALKABLE_RECTS_DEV,
  type Story53SpawnPoseDev
} from './Story53KitchenLayout';

export * from './Story53KitchenLayout';

const ROT_NORTH_WALL = 0;
const ROT_SOUTH_WALL = Math.PI;
const ROT_WEST_WALL = Math.PI / 2;
const ROT_EAST_WALL = -Math.PI / 2;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'steamer':
    case 'stand_mixer':
      return 0.86;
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

const IDS = STORY53_STATION_IDS;

const crate = (stationId: string, labelKo: string, ingredientId: string, z: number): Kitchen34StationPlacement =>
  station(stationId, labelKo, 'ingredient_crate', 'crate', -5.6, z, ROT_WEST_WALL, {
    defaultCrateIngredientId: ingredientId
  });

/** West prep / mix zone. */
const WEST_ZONE_STATIONS: readonly Kitchen34StationPlacement[] = [
  crate(IDS.flourCrate, '밀가루 상자', 'flour', -2.8),
  crate(IDS.beefCrate, '소고기 상자', 'beef', -1.4),
  crate(IDS.carrotCrate, '당근 상자', 'carrot', 0),
  crate(IDS.shrimpCrate, '새우 상자', 'shrimp', 1.4),
  crate(IDS.fishCrate, '생선 상자', 'fish', 2.8),
  station(IDS.mixer1, '스탠드 믹서 1', 'stand_mixer', 'stand_mixer', -3.5, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'mixing_bowl_1', kind: 'mixing_bowl' }
  }),
  station(IDS.mixer2, '스탠드 믹서 2', 'stand_mixer', 'stand_mixer', -2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'mixing_bowl_2', kind: 'mixing_bowl' }
  }),
  station(IDS.board1, '도마 1', 'chopping_board', 'chopping_board', -3.5, 3.5, ROT_SOUTH_WALL),
  station(IDS.board2, '도마 2', 'chopping_board', 'chopping_board', -2.8, 3.5, ROT_SOUTH_WALL),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', -2.1, 3.5, ROT_SOUTH_WALL),
  station(IDS.westIsland1, '서쪽 작업 섬 1', 'counter', 'counter', -3.5, 0, ROT_NORTH_WALL),
  station(IDS.westIsland2, '서쪽 작업 섬 2', 'counter', 'counter', -2.8, 0, ROT_NORTH_WALL)
];

/** East steam / serve / wash zone. */
const EAST_ZONE_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.steamer1, '대나무 찜기 1', 'steamer', 'steamer', 2.8, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'steamer_1', kind: 'bamboo_steamer' }
  }),
  station(IDS.steamer2, '대나무 찜기 2', 'steamer', 'steamer', 3.5, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'steamer_2', kind: 'bamboo_steamer' }
  }),
  station(IDS.serving, '만두 배식대', 'serving_station', 'serving', 4.9, -3.5, ROT_NORTH_WALL),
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
export const STORY53_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...WEST_ZONE_STATIONS,
  ...EAST_ZONE_STATIONS
];
/** Alias requested by the Wave 9 integration brief. */
export const STORY53_STATION_PLACEMENTS: readonly Kitchen34StationPlacement[] = STORY53_STATIONS_DEV;

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = STORY53_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const STORY53_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = STORY53_STATIONS_DEV.map(stationBox);

const ROOM = STORY53_ROOM_BOUNDS_DEV;
const MOVE = STORY53_MOVEMENT_BOUNDS_DEV;

export const STORY53_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 's53_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's53_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 's53_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 's53_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

/** Station + outer wall colliders (the drop is an off-floor hazard, not a wall). */
export const STORY53_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY53_STATION_COLLISION_BOXES_DEV,
  ...STORY53_WALL_COLLISION_BOXES_DEV
];
/** Alias requested by the Wave 9 integration brief. */
export const STORY53_STATIC_COLLIDERS_DEV: readonly StaticBoxXZ[] = STORY53_COLLISION_BOXES_DEV;

/** Chef centre on a zone or a walkway; anything else over the drop is the abyss. */
export function isStory53CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    STORY53_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

/** Course-table spawn (actor id → pose). */
export function getStory53CourseSpawnPose(actorId: string): Story53SpawnPoseDev {
  return getStory53SpawnPose(actorId);
}

export const STORY53_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'steamer_1',
  'steamer_2',
  'mixing_bowl_1',
  'mixing_bowl_2'
] as const;

export const STORY53_COURSE_METADATA = {
  courseId: STORY53_COURSE_ID,
  titleKo: STORY53_COURSE_TITLE_KO,
  recipeIds: STORY53_RECIPE_IDS,
  crateIngredients: STORY53_CRATE_INGREDIENTS,
  stations: STORY53_STATIONS_DEV,
  collisionBoxesDev: STORY53_COLLISION_BOXES_DEV,
  floorRectsDev: STORY53_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY53_WALKABLE_RECTS_DEV,
  dropRectDev: STORY53_DROP_RECT_DEV,
  movementBoundsDev: STORY53_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY53_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY53_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY53_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY53_INITIAL_CONTAINER_IDS_DEV,
  offFloorHazard: 'abyss',
  source: STORY53_SOURCE_METADATA
} as const;
