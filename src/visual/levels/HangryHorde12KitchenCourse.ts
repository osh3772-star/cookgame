/**
 * Hangry Horde 1-2 roast kitchen course data: interactive stations, colliders, walkability and
 * spawns for the shared Kitchen34 controller/scene. Values are DEV (see the layout module).
 *
 * Outer ring (against the walls): north 2 ovens + counters (plate 3), west chicken/potato crates,
 * east beef/carrot crates + trash, south 2 clean plates + serving hatch + plate return.
 * Inner core: two pass-through counter rows (z = ±1.75, open at both ends) around a prep row
 * (2 chopping boards, sink, coal-hearth counter). Every lane is ≥ 1.05 wide and connected.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getHangryHorde12SpawnPose,
  HANGRY_HORDE12_COURSE_ID,
  HANGRY_HORDE12_COURSE_TITLE_KO,
  HANGRY_HORDE12_CORE_ROWS_DEV,
  HANGRY_HORDE12_CRATE_INGREDIENTS,
  HANGRY_HORDE12_FLOOR_RECTS_DEV,
  HANGRY_HORDE12_MOVEMENT_BOUNDS_DEV,
  HANGRY_HORDE12_RECIPE_CANDIDATES,
  HANGRY_HORDE12_RECIPE_IDS,
  HANGRY_HORDE12_ROOM_BOUNDS_DEV,
  HANGRY_HORDE12_SOURCE_METADATA,
  HANGRY_HORDE12_SPAWN_POSES_DEV,
  HANGRY_HORDE12_STATION_HALF_GRID_DEV,
  HANGRY_HORDE12_STATION_IDS,
  HANGRY_HORDE12_THROW_BOUNDS_DEV,
  HANGRY_HORDE12_VIEW_BOUNDS_DEV,
  HANGRY_HORDE12_WALKABLE_RECTS_DEV,
  type HangryHorde12SpawnPoseDev
} from './HangryHorde12KitchenLayout';

export * from './HangryHorde12KitchenLayout';

const ROT_NORTH_WALL = 0;
const ROT_SOUTH_WALL = Math.PI;
const ROT_WEST_WALL = Math.PI / 2;
const ROT_EAST_WALL = -Math.PI / 2;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'oven':
      return 0.82;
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

const IDS = HANGRY_HORDE12_STATION_IDS;
const CORE = HANGRY_HORDE12_CORE_ROWS_DEV;

const OUTER_RING_STATIONS: readonly Kitchen34StationPlacement[] = [
  // North wall: arched ovens with landing counters between them.
  station(IDS.oven1, '로스트 오븐 1', 'oven', 'oven', -1.4, -3.5, ROT_NORTH_WALL),
  station(IDS.northCounterWest, '오븐 사이 작업대 (서)', 'counter', 'counter', -0.7, -3.5, ROT_NORTH_WALL),
  station(IDS.northPlate3, '오븐 사이 접시 작업대', 'counter', 'counter', 0, -3.5, ROT_NORTH_WALL, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(IDS.northCounterEast, '오븐 사이 작업대 (동)', 'counter', 'counter', 0.7, -3.5, ROT_NORTH_WALL),
  station(IDS.oven2, '로스트 오븐 2', 'oven', 'oven', 1.4, -3.5, ROT_NORTH_WALL),
  // West wall: chicken (NW) and potato (SW) crates.
  station(IDS.chickenCrate, '닭고기 상자', 'ingredient_crate', 'crate', -5.6, -2.1, ROT_WEST_WALL, {
    defaultCrateIngredientId: 'chicken'
  }),
  station(IDS.westCounter, '서쪽 벽 작업대', 'counter', 'counter', -5.6, -0.7, ROT_WEST_WALL),
  station(IDS.potatoCrate, '감자 상자', 'ingredient_crate', 'crate', -5.6, 1.4, ROT_WEST_WALL, {
    defaultCrateIngredientId: 'potato'
  }),
  // East wall: meat joint (NE) and carrot (SE) crates, coal-bin corner used as the trash.
  station(IDS.beefCrate, '덩어리 고기 상자 (소고기)', 'ingredient_crate', 'crate', 5.6, -2.1, ROT_EAST_WALL, {
    defaultCrateIngredientId: 'beef'
  }),
  station(IDS.eastCounter, '동쪽 벽 작업대', 'counter', 'counter', 5.6, -0.7, ROT_EAST_WALL),
  station(IDS.carrotCrate, '당근 상자', 'ingredient_crate', 'crate', 5.6, 1.4, ROT_EAST_WALL, {
    defaultCrateIngredientId: 'carrot'
  }),
  station(IDS.trash, '폐기구', 'trash_bin', 'counter', 5.6, 2.8, ROT_EAST_WALL),
  // South wall: clean plates, serving hatch, dirty plate return.
  station(IDS.plate1, '접시 작업대 1', 'counter', 'counter', -2.1, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(IDS.plate2, '접시 작업대 2', 'counter', 'counter', -1.4, 3.5, ROT_SOUTH_WALL, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  station(IDS.serving, '로스트 배식구', 'serving_station', 'serving', 0, 3.5, ROT_SOUTH_WALL),
  station(IDS.plateReturn, '더러운 접시 반환대', 'return_station', 'return', 1.4, 3.5, ROT_SOUTH_WALL)
];

const CORE_PASS_STATIONS: readonly Kitchen34StationPlacement[] = [
  ...CORE.passXs.map((x, index) =>
    station(`h12_core_pass_n_${index + 1}`, `안쪽 북쪽 전달대 ${index + 1}`, 'counter', 'counter', x, CORE.northPassZ, ROT_SOUTH_WALL)
  ),
  ...CORE.passXs.map((x, index) =>
    station(`h12_core_pass_s_${index + 1}`, `안쪽 남쪽 전달대 ${index + 1}`, 'counter', 'counter', x, CORE.southPassZ, ROT_NORTH_WALL)
  )
];

const CORE_PREP_STATIONS: readonly Kitchen34StationPlacement[] = [
  station(IDS.board1, '안쪽 도마 1', 'chopping_board', 'chopping_board', -1.4, CORE.prepZ, ROT_NORTH_WALL),
  station(IDS.board2, '안쪽 도마 2', 'chopping_board', 'chopping_board', -0.7, CORE.prepZ, ROT_NORTH_WALL),
  station(IDS.sink, '안쪽 싱크대', 'sink', 'sink', 0, CORE.prepZ, ROT_NORTH_WALL),
  station(IDS.hearth, '석탄 화덕 작업대 (장식 불빛)', 'counter', 'counter', 0.7, CORE.prepZ, ROT_NORTH_WALL)
];

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const HANGRY_HORDE12_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...OUTER_RING_STATIONS,
  ...CORE_PASS_STATIONS,
  ...CORE_PREP_STATIONS
];

function stationBox(s: Kitchen34StationPlacement): StaticBoxXZ {
  const half = HANGRY_HORDE12_STATION_HALF_GRID_DEV;
  const [x, , z] = s.position;
  return {
    id: s.stationId,
    minX: Number((x - half).toFixed(4)),
    maxX: Number((x + half).toFixed(4)),
    minZ: Number((z - half).toFixed(4)),
    maxZ: Number((z + half).toFixed(4))
  };
}

export const HANGRY_HORDE12_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  HANGRY_HORDE12_STATIONS_DEV.map(stationBox);

const ROOM = HANGRY_HORDE12_ROOM_BOUNDS_DEV;
const MOVE = HANGRY_HORDE12_MOVEMENT_BOUNDS_DEV;

export const HANGRY_HORDE12_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  { id: 'h12_wall_west', minX: ROOM.minX, maxX: MOVE.minX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'h12_wall_east', minX: MOVE.maxX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: ROOM.maxZ },
  { id: 'h12_wall_north', minX: MOVE.minX, maxX: MOVE.maxX, minZ: ROOM.minZ, maxZ: MOVE.minZ },
  { id: 'h12_wall_south', minX: MOVE.minX, maxX: MOVE.maxX, minZ: MOVE.maxZ, maxZ: ROOM.maxZ }
];

export const HANGRY_HORDE12_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...HANGRY_HORDE12_STATION_COLLISION_BOXES_DEV,
  ...HANGRY_HORDE12_WALL_COLLISION_BOXES_DEV
];

export function isHangryHorde12CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= MOVE.minX &&
    x <= MOVE.maxX &&
    z >= MOVE.minZ &&
    z <= MOVE.maxZ &&
    HANGRY_HORDE12_WALKABLE_RECTS_DEV.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ)
  );
}

export function getHangryHorde12CourseSpawnPose(actorId: string): HangryHorde12SpawnPoseDev {
  return getHangryHorde12SpawnPose(actorId);
}

export const HANGRY_HORDE12_INITIAL_CONTAINER_IDS_DEV = ['plate_1', 'plate_2', 'plate_3'] as const;

export const HANGRY_HORDE12_COURSE_METADATA = {
  courseId: HANGRY_HORDE12_COURSE_ID,
  titleKo: HANGRY_HORDE12_COURSE_TITLE_KO,
  recipeIds: HANGRY_HORDE12_RECIPE_IDS,
  recipeCandidates: HANGRY_HORDE12_RECIPE_CANDIDATES,
  crateIngredients: HANGRY_HORDE12_CRATE_INGREDIENTS,
  stations: HANGRY_HORDE12_STATIONS_DEV,
  collisionBoxesDev: HANGRY_HORDE12_COLLISION_BOXES_DEV,
  floorRectsDev: HANGRY_HORDE12_FLOOR_RECTS_DEV,
  walkableRectsDev: HANGRY_HORDE12_WALKABLE_RECTS_DEV,
  movementBoundsDev: HANGRY_HORDE12_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: HANGRY_HORDE12_THROW_BOUNDS_DEV,
  viewBoundsDev: HANGRY_HORDE12_VIEW_BOUNDS_DEV,
  spawnPosesDev: HANGRY_HORDE12_SPAWN_POSES_DEV,
  initialContainerIdsDev: HANGRY_HORDE12_INITIAL_CONTAINER_IDS_DEV,
  source: HANGRY_HORDE12_SOURCE_METADATA
} as const;
