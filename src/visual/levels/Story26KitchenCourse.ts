/** Pure authored DEV course data for Story 2-6; rotating motion and final floor union are integrated separately. */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY26_COURSE_ID,
  STORY26_EXTINGUISHER_STAND_ID,
  STORY26_GRID_STEP_DEV,
  STORY26_MAIN_FLOOR_DEV,
  STORY26_MOVEMENT_BOUNDS_DEV,
  STORY26_PLATE_RETURN_ID,
  STORY26_RECIPE_IDS,
  STORY26_SERVICE_LEDGE_DEV,
  STORY26_STATION_MODEL_TARGET_XZ_DEV,
  STORY26_TURNTABLE_PIVOT_DEV,
  STORY26_TURNTABLE_RADIUS_DEV,
  STORY26_VIEW_BOUNDS_DEV
} from './Story26KitchenLayout';

export {
  STORY26_COURSE_ID,
  STORY26_EXTINGUISHER_STAND_ID,
  STORY26_GRID_STEP_DEV,
  STORY26_MAIN_FLOOR_DEV,
  STORY26_MOVEMENT_BOUNDS_DEV,
  STORY26_PLATE_RETURN_ID,
  STORY26_RECIPE_IDS,
  STORY26_SERVICE_LEDGE_DEV,
  STORY26_STATION_MODEL_TARGET_XZ_DEV,
  STORY26_TURNTABLE_PIVOT_DEV,
  STORY26_TURNTABLE_RADIUS_DEV,
  STORY26_VIEW_BOUNDS_DEV
};

export const STORY26_COURSE_TITLE_KO = '스토리 2-6 · 회전 광산 버거 주방';
export const STORY26_CRATE_INGREDIENTS = ['burger_bun', 'beef', 'cheese'] as const;
export const STORY26_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [1.4, -2.8];
export const STORY26_REQUIRES_WASH_ON_RETURN = true;
export const STORY26_WASH_DURATION_TICKS_DEV = 2;
export const STORY26_RETURN_DELAY_TICKS_DEV = 4;
export const STORY26_ROUND_DURATION_SECONDS_DEV = 240;

const HALF_TILE = STORY26_GRID_STEP_DEV * 0.5;

export const STORY26_ROTATING_STATION_IDS: readonly string[] = [
  's26_hob_pan_1',
  's26_rotating_plate_1',
  's26_rotating_plate_2',
  's26_hob_pan_2',
  's26_rotating_plate_3',
  's26_rotating_plate_4',
  's26_hob_pan_3'
];

const DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<Record<string, readonly [number, number]>> = {
  s26_sink: [STORY26_GRID_STEP_DEV, HALF_TILE]
};

export const STORY26_DOUBLE_SPAN_MODELS_DEV = {
  s26_sink: { spanX: STORY26_GRID_STEP_DEV, spanZ: STORY26_GRID_STEP_DEV * 2, rotationY: 0 }
} as const;

type Station = Kitchen34StationPlacement;

function createStation(
  stationId: string,
  labelKo: string,
  simKind: Station['simKind'],
  equipmentKey: Station['equipmentKey'],
  x: number,
  z: number,
  rotationY = 0,
  options?: {
    readonly initialContainer?: Station['initialContainer'];
    readonly defaultCrateIngredientId?: string;
  }
): Station {
  const workY =
    simKind === 'hob'
      ? 0.864
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, workY, z];
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    position,
    workPoint,
    rotationY,
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {}),
    ...(options?.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {})
  };
}

// Rear rubble is non-interactive backdrop and is intentionally excluded from stations and colliders.
const FIXED_STATIONS: readonly Kitchen34StationPlacement[] = [
  // North row: empty worktops separate crates and the fixed extinguisher/trash.
  createStation('s26_north_counter_west_1', '북측 서쪽 작업대 1', 'counter', 'counter', -4.9, -2.8),
  createStation('s26_north_counter_west_2', '북측 서쪽 작업대 2', 'counter', 'counter', -4.2, -2.8),
  createStation('s26_crate_bun', '번 상자', 'ingredient_crate', 'crate', -3.5, -2.8, 0, {
    defaultCrateIngredientId: 'burger_bun'
  }),
  createStation('s26_north_counter_bun_beef', '북측 빈 작업대', 'counter', 'counter', -2.8, -2.8),
  createStation('s26_crate_beef', '소고기 상자', 'ingredient_crate', 'crate', -2.1, -2.8, 0, {
    defaultCrateIngredientId: 'beef'
  }),
  createStation('s26_north_counter_beef_cheese', '북측 빈 작업대', 'counter', 'counter', -1.4, -2.8),
  createStation('s26_crate_cheese', '치즈 상자', 'ingredient_crate', 'crate', -0.7, -2.8, 0, {
    defaultCrateIngredientId: 'cheese'
  }),
  createStation('s26_north_counter_center_1', '북측 중앙 작업대 1', 'counter', 'counter', 0, -2.8),
  createStation('s26_north_counter_center_2', '북측 중앙 작업대 2', 'counter', 'counter', 0.7, -2.8),
  createStation(
    STORY26_EXTINGUISHER_STAND_ID,
    '소화기 거치대',
    'counter',
    'counter',
    STORY26_EXTINGUISHER_STAND_XZ_DEV[0],
    STORY26_EXTINGUISHER_STAND_XZ_DEV[1]
  ),
  createStation('s26_north_counter_east_1', '북측 동쪽 작업대 1', 'counter', 'counter', 2.1, -2.8),
  createStation('s26_north_counter_east_2', '북측 동쪽 작업대 2', 'counter', 'counter', 2.8, -2.8),
  createStation('s26_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', 3.5, -2.8),
  createStation('s26_north_counter_east_3', '북측 동쪽 작업대 3', 'counter', 'counter', 4.2, -2.8),
  createStation('s26_north_counter_east_4', '북측 동쪽 작업대 4', 'counter', 'counter', 4.9, -2.8),

  // Fixed west sink and two walkway-side worktops.
  createStation('s26_left_counter_1', '좌측 빈 작업대 1', 'counter', 'counter', -5.25, 0),
  createStation('s26_left_counter_2', '좌측 빈 작업대 2', 'counter', 'counter', -4.55, 0),
  createStation('s26_sink', '싱크대·건조대 (C 설거지)', 'sink', 'sink', -3.15, 0),

  // Fixed east chopping-board wall; the two blank cells separate its boards.
  createStation('s26_right_wall_counter_1', '우측 벽 빈 작업대 1', 'counter', 'counter', 2.8, -2.1, -Math.PI / 2),
  createStation('s26_board_1', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', 2.8, -1.4, -Math.PI / 2),
  createStation('s26_right_wall_counter_2', '우측 벽 빈 작업대 2', 'counter', 'counter', 2.8, -0.7, -Math.PI / 2),
  createStation('s26_board_2', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', 2.8, 0, -Math.PI / 2),

  // South-facing service pair on the lower-right spur.
  createStation(STORY26_PLATE_RETURN_ID, '더러운 접시 반환대', 'return_station', 'return', 3.15, 2.45),
  createStation('s26_serving', '배식대', 'serving_station', 'serving', 4.2, 2.45)
];

const ROTATING_STATIONS: readonly Kitchen34StationPlacement[] = [
  createStation('s26_hob_pan_1', '팬 화구 1', 'hob', 'pan_hob', 0, -2.1, 0, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  createStation('s26_rotating_plate_1', '접시 작업대 1', 'counter', 'counter', 0, -1.4, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  createStation('s26_rotating_plate_2', '접시 작업대 2', 'counter', 'counter', 0, -0.7, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  createStation('s26_hob_pan_2', '팬 화구 2', 'hob', 'pan_hob', 0, 0, 0, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  createStation('s26_rotating_plate_3', '접시 작업대 3', 'counter', 'counter', 0, 0.7, 0, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  createStation('s26_rotating_plate_4', '접시 작업대 4', 'counter', 'counter', 0, 1.4, 0, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),
  createStation('s26_hob_pan_3', '팬 화구 3', 'hob', 'pan_hob', 0, 2.1, 0, {
    initialContainer: { containerId: 'pan_3', kind: 'pan' }
  })
];

/** Fixed world-space stations plus pivot-local turntable stations at initial yaw zero. */
export const STORY26_STATIONS: readonly Kitchen34StationPlacement[] = [
  ...FIXED_STATIONS,
  ...ROTATING_STATIONS
];

function createCollisionBox(
  station: Kitchen34StationPlacement,
  pivotLocal = false
): StaticBoxXZ {
  const doubleSpan = DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
  const halfX = doubleSpan ? doubleSpan[0] : HALF_TILE;
  const halfZ = doubleSpan ? doubleSpan[1] : HALF_TILE;
  const stationX = station.position[0] - (pivotLocal ? STORY26_TURNTABLE_PIVOT_DEV.x : 0);
  const stationZ = station.position[2] - (pivotLocal ? STORY26_TURNTABLE_PIVOT_DEV.z : 0);
  return {
    id: station.stationId,
    minX: Number((stationX - halfX).toFixed(4)),
    maxX: Number((stationX + halfX).toFixed(4)),
    minZ: Number((stationZ - halfZ).toFixed(4)),
    maxZ: Number((stationZ + halfZ).toFixed(4))
  };
}

/** Fixed world-space station colliders; non-interactive backdrop is excluded. */
export const STORY26_FIXED_COLLISION_BOXES: readonly StaticBoxXZ[] = FIXED_STATIONS.map(
  (station) => createCollisionBox(station)
);

/** Turntable colliders in pivot-local coordinates, matching initial yaw zero. */
export const STORY26_ROTATING_COLLISION_BOXES: readonly StaticBoxXZ[] = ROTATING_STATIONS.map(
  (station) => createCollisionBox(station, true)
);

/** Authored DEV positions in open passage space, away from station footprints. */
export const STORY26_SPAWN_POSES_DEV: readonly IslandPlanarPose[] = [
  { x: -4.2, z: -1.4, yaw: 0 },
  { x: 4.2, z: -1.4, yaw: Math.PI },
  { x: -4.2, z: 1.4, yaw: 0 },
  { x: 4.2, z: 1.4, yaw: Math.PI }
];

export function getStory26SpawnForIndex(index: number): IslandPlanarPose {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const pose = STORY26_SPAWN_POSES_DEV[safeIndex % STORY26_SPAWN_POSES_DEV.length];
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

export const STORY26_COURSE_METADATA = {
  courseId: STORY26_COURSE_ID,
  titleKo: STORY26_COURSE_TITLE_KO,
  recipeIds: STORY26_RECIPE_IDS,
  crateIngredients: STORY26_CRATE_INGREDIENTS,
  plateReturnId: STORY26_PLATE_RETURN_ID,
  extinguisherStandId: STORY26_EXTINGUISHER_STAND_ID,
  extinguisherStandWorldXZ: STORY26_EXTINGUISHER_STAND_XZ_DEV,
  extinguisherStandWorldPose: {
    x: STORY26_EXTINGUISHER_STAND_XZ_DEV[0],
    y: 0,
    z: STORY26_EXTINGUISHER_STAND_XZ_DEV[1],
    workY: 0.8
  },
  requiresWashOnReturn: STORY26_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY26_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY26_RETURN_DELAY_TICKS_DEV,
  roundDurationSecondsDev: STORY26_ROUND_DURATION_SECONDS_DEV,
  initialPlateCount: 4,
  movementBounds: STORY26_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY26_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY26_STATION_MODEL_TARGET_XZ_DEV,
  doubleSpanModelsDev: STORY26_DOUBLE_SPAN_MODELS_DEV,
  mainFloorDev: STORY26_MAIN_FLOOR_DEV,
  serviceLedgeDev: STORY26_SERVICE_LEDGE_DEV,
  turntablePivotDev: STORY26_TURNTABLE_PIVOT_DEV,
  turntableRadiusDev: STORY26_TURNTABLE_RADIUS_DEV,
  rotatingStationIds: STORY26_ROTATING_STATION_IDS,
  rotatingCollisionBoxes: STORY26_ROTATING_COLLISION_BOXES,
  fixedCollisionBoxes: STORY26_FIXED_COLLISION_BOXES,
  spawnNote:
    'Indices 0,1 are upper-left and upper-right DEV chef spawns; indices 2,3 are lower passage placeholders. Exact retail spawn positions are unmeasured.'
} as const;
