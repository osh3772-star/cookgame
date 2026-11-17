/**
 * Pure Story 3-3 pizza course data. Only the four ingredient-crate cells are assigned to
 * the separate orbit groups; central/cardinal work pads and all other stations remain fixed.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY33_CARDINAL_PAD_IDS,
  STORY33_CRATE_STATION_IDS,
  STORY33_COURSE_ID,
  STORY33_EXTINGUISHER_STAND_ID,
  STORY33_FLOOR_RECTS_DEV,
  STORY33_GRID_STEP_DEV,
  STORY33_INNER_CRATE_OFFSETS_DEV,
  STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_INNER_MOVING_STATION_IDS,
  STORY33_MAIN_FLOOR_DEV,
  STORY33_MOVEMENT_BOUNDS_DEV,
  STORY33_MOVING_STATION_IDS,
  STORY33_ORBIT_OBSERVATION_DEV,
  STORY33_ORBIT_PIVOT_DEV,
  STORY33_OUTER_CRATE_OFFSETS_DEV,
  STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_OUTER_MOVING_STATION_IDS,
  STORY33_OVEN_ALCOVES_DEV,
  STORY33_PLATE_IDS,
  STORY33_PLATE_RETURN_ID,
  STORY33_RECIPE_IDS,
  STORY33_SINK_ID,
  STORY33_STATION_MODEL_TARGET_XZ_DEV,
  STORY33_SERVING_STATION_ID,
  STORY33_VIEW_BOUNDS_DEV
} from './Story33KitchenLayout';

export {
  STORY33_CARDINAL_PAD_IDS,
  STORY33_CRATE_STATION_IDS,
  STORY33_COURSE_ID,
  STORY33_EXTINGUISHER_STAND_ID,
  STORY33_FLOOR_RECTS_DEV,
  STORY33_GRID_STEP_DEV,
  STORY33_INNER_CRATE_OFFSETS_DEV,
  STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_INNER_MOVING_STATION_IDS,
  STORY33_MAIN_FLOOR_DEV,
  STORY33_MOVEMENT_BOUNDS_DEV,
  STORY33_MOVING_STATION_IDS,
  STORY33_ORBIT_OBSERVATION_DEV,
  STORY33_ORBIT_PIVOT_DEV,
  STORY33_OUTER_CRATE_OFFSETS_DEV,
  STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_OUTER_MOVING_STATION_IDS,
  STORY33_OVEN_ALCOVES_DEV,
  STORY33_PLATE_IDS,
  STORY33_PLATE_RETURN_ID,
  STORY33_RECIPE_IDS,
  STORY33_SINK_ID,
  STORY33_STATION_MODEL_TARGET_XZ_DEV,
  STORY33_SERVING_STATION_ID,
  STORY33_VIEW_BOUNDS_DEV
} from './Story33KitchenLayout';

export const STORY33_COURSE_TITLE_KO = '스토리 3-3 · 성 안의 회전 피자 주방';
export const STORY33_CRATE_INGREDIENTS = ['pizza_dough', 'tomato', 'cheese', 'pepperoni'] as const;
export const STORY33_INGREDIENT_ALIASES_DEV = {
  visualSausageLabel: '소시지',
  engineIngredientId: 'pepperoni',
  recipeId: 'base.pizza.pepperoni',
  note: 'Source crate icon looks like sausage; reuse the existing pepperoni ingredient and recipe.'
} as const;

export const STORY33_INITIAL_PLATE_STATION_IDS = [
  STORY33_PLATE_IDS.left,
  STORY33_PLATE_IDS.center,
  STORY33_PLATE_IDS.right
] as const;
export const STORY33_INITIAL_CONTAINER_IDS = ['plate_1', 'plate_2', 'plate_3'] as const;
export const STORY33_INITIAL_PLATE_COUNT = STORY33_INITIAL_CONTAINER_IDS.length;

export const STORY33_REQUIRES_WASH_ON_RETURN = true;
// Reused DEV durations; source washing/return timings have not been measured.
export const STORY33_WASH_DURATION_TICKS_DEV = 2;
export const STORY33_RETURN_DELAY_TICKS_DEV = 4;
export const STORY33_ROUND_DURATION_SECONDS_DEV = 240;

export const STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV = {
  stationId: STORY33_EXTINGUISHER_STAND_ID,
  x: 2.8,
  y: STORY33_MAIN_FLOOR_DEV.y,
  z: -2.45,
  status: 'unclassified_red_prop_dev_slot',
  note: 'Top-right upright red prop; function is unconfirmed and is not asserted to be an extinguisher.'
} as const;

export const STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV = {
  x: STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV.x,
  y: STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV.y,
  z: STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV.z,
  workY: STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV.y + 0.8
} as const;

export const STORY33_EXT_SLOT_DEV = {
  ...STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV,
  worldPose: STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV
} as const;

const HALF_TILE = STORY33_GRID_STEP_DEV * 0.5;

export const STORY33_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY33_SINK_ID]: [STORY33_GRID_STEP_DEV, HALF_TILE],
  [STORY33_SERVING_STATION_ID]: [HALF_TILE, STORY33_GRID_STEP_DEV]
};

export const STORY33_DOUBLE_SPAN_MODELS_DEV = {
  [STORY33_SINK_ID]: {
    spanX: STORY33_GRID_STEP_DEV * 2,
    spanZ: STORY33_GRID_STEP_DEV,
    rotationY: Math.PI / 2
  },
  [STORY33_SERVING_STATION_ID]: {
    spanX: STORY33_GRID_STEP_DEV,
    spanZ: STORY33_GRID_STEP_DEV * 2,
    rotationY: -Math.PI / 2
  }
} as const;

export const STORY33_PLATE_RETURN_MODE = 'dirty_return_dev' as const;
export const STORY33_WASH_STATUS = 'confirmed_wash_action_dev_timing_unmeasured' as const;
export const STORY33_RETURN_STATUS = 'confirmed_dirty_return_dev_timing_unmeasured' as const;

export const STORY33_COURSE_METADATA = {
  courseId: STORY33_COURSE_ID,
  titleKo: STORY33_COURSE_TITLE_KO,
  recipeIds: STORY33_RECIPE_IDS,
  crateIngredients: STORY33_CRATE_INGREDIENTS,
  ingredientAliasesDev: STORY33_INGREDIENT_ALIASES_DEV,
  requiresWashOnReturn: STORY33_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY33_WASH_DURATION_TICKS_DEV,
  washStatus: STORY33_WASH_STATUS,
  returnDelayTicksDev: STORY33_RETURN_DELAY_TICKS_DEV,
  plateReturnId: STORY33_PLATE_RETURN_ID,
  plateReturnMode: STORY33_PLATE_RETURN_MODE,
  plateReturnStatus: STORY33_RETURN_STATUS,
  servingStationId: STORY33_SERVING_STATION_ID,
  sinkId: STORY33_SINK_ID,
  extinguisherStandId: STORY33_EXTINGUISHER_STAND_ID,
  unclassifiedRedPropSlotDev: STORY33_EXT_SLOT_DEV,
  roundDurationSecondsDev: STORY33_ROUND_DURATION_SECONDS_DEV,
  timerStartRule: 'normal_countdown_from_round_start_dev',
  initialPlateCount: STORY33_INITIAL_PLATE_COUNT,
  initialPlateStationIds: STORY33_INITIAL_PLATE_STATION_IDS,
  initialContainerIds: STORY33_INITIAL_CONTAINER_IDS,
  floorRects: STORY33_FLOOR_RECTS_DEV,
  ovenAlcoves: STORY33_OVEN_ALCOVES_DEV,
  orbitPivot: STORY33_ORBIT_PIVOT_DEV,
  innerCrateOrbitRadiusDev: STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
  outerCrateOrbitRadiusDev: STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV,
  innerMovingStationIds: STORY33_INNER_MOVING_STATION_IDS,
  outerMovingStationIds: STORY33_OUTER_MOVING_STATION_IDS,
  movingStationIds: STORY33_MOVING_STATION_IDS,
  orbitObservationDev: STORY33_ORBIT_OBSERVATION_DEV,
  movementBounds: STORY33_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY33_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY33_STATION_MODEL_TARGET_XZ_DEV,
  doubleSpanModelsDev: STORY33_DOUBLE_SPAN_MODELS_DEV
} as const;

interface StationEntry {
  readonly placement: Kitchen34StationPlacement;
}

function entry(
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  rotationY = 0,
  options?: {
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
    readonly defaultCrateIngredientId?: string;
  }
): StationEntry {
  const y = STORY33_MAIN_FLOOR_DEV.y;
  const localWorkY =
    simKind === 'oven'
      ? 0.82
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  const position: Vec3Tuple = [x, y, z];
  const workPoint: Vec3Tuple = [x, Number((y + localWorkY).toFixed(4)), z];
  return {
    placement: {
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
    }
  };
}

const topRow: readonly StationEntry[] = [
  entry('s33_top_1', '북쪽 작업대 1', 'counter', 'counter', -4.2, -2.45),
  entry('s33_top_2', '북쪽 작업대 2', 'counter', 'counter', -3.5, -2.45),
  entry('s33_trash', '쓰레기통', 'trash_bin', 'counter', -2.8, -2.45),
  entry('s33_top_4', '북쪽 작업대 4', 'counter', 'counter', -2.1, -2.45),
  entry('s33_board_1', '도마 1', 'chopping_board', 'chopping_board', -1.4, -2.45),
  entry('s33_top_6', '북쪽 작업대 6', 'counter', 'counter', -0.7, -2.45),
  entry('s33_top_7', '북쪽 작업대 7', 'counter', 'counter', 0, -2.45),
  entry('s33_top_8', '북쪽 작업대 8', 'counter', 'counter', 0.7, -2.45),
  entry('s33_board_2', '도마 2', 'chopping_board', 'chopping_board', 1.4, -2.45),
  entry('s33_top_10', '북쪽 작업대 10', 'counter', 'counter', 2.1, -2.45),
  entry(
    STORY33_EXTINGUISHER_STAND_ID,
    '붉은 세로 물체 위치 (DEV · 기능 미확인)',
    'counter',
    'counter',
    STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV.x,
    STORY33_UNCLASSIFIED_RED_PROP_SLOT_DEV.z
  ),
  entry('s33_top_12', '북쪽 작업대 12', 'counter', 'counter', 3.5, -2.45),
  entry('s33_top_13', '북쪽 작업대 13', 'counter', 'counter', 4.2, -2.45)
];

const southRow: readonly StationEntry[] = [
  entry('s33_south_1', '남쪽 작업대 1', 'counter', 'counter', -2.1, 2.45, Math.PI),
  entry('s33_south_2', '남쪽 작업대 2', 'counter', 'counter', -1.4, 2.45, Math.PI),
  entry('s33_south_3', '남쪽 작업대 3', 'counter', 'counter', -0.7, 2.45, Math.PI),
  entry('s33_south_4', '남쪽 작업대 4', 'counter', 'counter', 0, 2.45, Math.PI),
  entry('s33_south_5', '남쪽 작업대 5', 'counter', 'counter', 0.7, 2.45, Math.PI),
  entry('s33_south_6', '남쪽 작업대 6', 'counter', 'counter', 1.4, 2.45, Math.PI),
  entry('s33_south_7', '남쪽 작업대 7', 'counter', 'counter', 2.1, 2.45, Math.PI)
];

const mainStations: readonly StationEntry[] = [
  entry(STORY33_SINK_ID, '싱크대', 'sink', 'sink', -4.55, 0, Math.PI / 2),
  entry('s33_left_work', '좌측 빈 작업대', 'counter', 'counter', -3.5, 0, Math.PI / 2),
  entry(STORY33_PLATE_IDS.left, '접시 작업대 왼쪽', 'counter', 'counter', -2.8, 0, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),

  entry(STORY33_CARDINAL_PAD_IDS.north, '북쪽 고정 작업 패드', 'counter', 'counter', 0, -1.4),
  entry(STORY33_CARDINAL_PAD_IDS.east, '동쪽 고정 작업 패드', 'counter', 'counter', 1.4, 0, -Math.PI / 2),
  entry(STORY33_CARDINAL_PAD_IDS.south, '남쪽 고정 작업 패드', 'counter', 'counter', 0, 1.4, Math.PI),
  entry(STORY33_CARDINAL_PAD_IDS.west, '서쪽 고정 작업 패드', 'counter', 'counter', -1.4, 0, Math.PI / 2),
  entry(STORY33_PLATE_IDS.center, '접시 작업대 중앙', 'counter', 'counter', 0, 0, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  entry(STORY33_CRATE_STATION_IDS.pepperoni, '소시지 상자 (엔진 ID: pepperoni)', 'ingredient_crate', 'crate', STORY33_INNER_CRATE_OFFSETS_DEV[0].x, STORY33_INNER_CRATE_OFFSETS_DEV[0].z, 0, {
    defaultCrateIngredientId: 'pepperoni'
  }),
  entry(STORY33_CRATE_STATION_IDS.dough, '피자 도우 상자', 'ingredient_crate', 'crate', STORY33_INNER_CRATE_OFFSETS_DEV[1].x, STORY33_INNER_CRATE_OFFSETS_DEV[1].z, 0, {
    defaultCrateIngredientId: 'pizza_dough'
  }),
  entry(STORY33_CRATE_STATION_IDS.cheese, '치즈 상자', 'ingredient_crate', 'crate', STORY33_OUTER_CRATE_OFFSETS_DEV[0].x, STORY33_OUTER_CRATE_OFFSETS_DEV[0].z, 0, {
    defaultCrateIngredientId: 'cheese'
  }),
  entry(STORY33_CRATE_STATION_IDS.tomato, '토마토 상자', 'ingredient_crate', 'crate', STORY33_OUTER_CRATE_OFFSETS_DEV[1].x, STORY33_OUTER_CRATE_OFFSETS_DEV[1].z, 0, {
    defaultCrateIngredientId: 'tomato'
  }),

  entry(STORY33_PLATE_IDS.right, '접시 작업대 오른쪽', 'counter', 'counter', 2.8, 0, 0, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  entry('s33_right_work_1', '우측 빈 작업대 1', 'counter', 'counter', 3.5, 0, -Math.PI / 2),
  entry('s33_right_work_2', '우측 빈 작업대 2', 'counter', 'counter', 4.2, 0, -Math.PI / 2),
  entry(STORY33_PLATE_RETURN_ID, '접시 반환대 (보라 패드 · 더러운 접시)', 'return_station', 'return', 4.9, 0, -Math.PI / 2),
  entry(STORY33_SERVING_STATION_ID, '배식구', 'serving_station', 'serving', 4.9, -1.4, -Math.PI / 2),

  entry('s33_oven_left', '좌측 하단 오븐', 'oven', 'oven', -5.6, 2.1, 3 * Math.PI / 4),
  entry('s33_oven_right', '우측 하단 오븐', 'oven', 'oven', 5.6, 2.1, -3 * Math.PI / 4)
];

const STORY33_STATION_ENTRIES: readonly StationEntry[] = [
  ...topRow,
  ...southRow,
  ...mainStations
];

export const STORY33_STATIONS: readonly Kitchen34StationPlacement[] = STORY33_STATION_ENTRIES.map(
  (item) => item.placement
);
const MOVING_IDS = new Set<string>(STORY33_MOVING_STATION_IDS);

export const STORY33_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY33_SINK_ID]: [STORY33_GRID_STEP_DEV, HALF_TILE],
  [STORY33_SERVING_STATION_ID]: [HALF_TILE, STORY33_GRID_STEP_DEV]
};

export const STORY33_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY33_STATIONS.map((station) => {
  const span = STORY33_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
  const halfX = span ? span[0] : HALF_TILE;
  const halfZ = span ? span[1] : HALF_TILE;
  return {
    id: station.stationId,
    minX: Number((station.position[0] - halfX).toFixed(4)),
    maxX: Number((station.position[0] + halfX).toFixed(4)),
    minZ: Number((station.position[2] - halfZ).toFixed(4)),
    maxZ: Number((station.position[2] + halfZ).toFixed(4))
  };
});

export const STORY33_FIXED_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY33_COLLISION_BOXES.filter(
  (box) => !MOVING_IDS.has(box.id)
);
export const STORY33_MOVING_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = STORY33_COLLISION_BOXES.filter(
  (box) => MOVING_IDS.has(box.id)
);

export interface Story33SpawnPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Four open quadrant aisles between the inner/outer moving crate paths (all DEV). */
export const STORY33_SPAWN_POSES_DEV: readonly Story33SpawnPose[] = [
  { x: -1.05, y: STORY33_MAIN_FLOOR_DEV.y, z: -1.05, yaw: Math.PI / 4 },
  { x: 1.05, y: STORY33_MAIN_FLOOR_DEV.y, z: -1.05, yaw: -Math.PI / 4 },
  { x: -1.05, y: STORY33_MAIN_FLOOR_DEV.y, z: 1.05, yaw: 3 * Math.PI / 4 },
  { x: 1.05, y: STORY33_MAIN_FLOOR_DEV.y, z: 1.05, yaw: -3 * Math.PI / 4 }
];

export function getStory33SpawnForIndex(index: number): Story33SpawnPose {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const pose = STORY33_SPAWN_POSES_DEV[safeIndex % STORY33_SPAWN_POSES_DEV.length];
  return { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw };
}

export const STORY33_COURSE_METADATA = {
  courseId: STORY33_COURSE_ID,
  titleKo: STORY33_COURSE_TITLE_KO,
  recipeIds: STORY33_RECIPE_IDS,
  crateIngredients: STORY33_CRATE_INGREDIENTS,
  ingredientAliasesDev: STORY33_INGREDIENT_ALIASES_DEV,
  requiresWashOnReturn: STORY33_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY33_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY33_RETURN_DELAY_TICKS_DEV,
  washTimingStatus: STORY33_WASH_STATUS,
  returnTimingStatus: STORY33_RETURN_STATUS,
  plateReturnId: STORY33_PLATE_RETURN_ID,
  plateReturnMode: STORY33_PLATE_RETURN_MODE,
  servingStationId: STORY33_SERVING_STATION_ID,
  sinkId: STORY33_SINK_ID,
  extinguisherStandId: STORY33_EXTINGUISHER_STAND_ID,
  extSlotDev: STORY33_EXT_SLOT_DEV,
  roundDurationSecondsDev: STORY33_ROUND_DURATION_SECONDS_DEV,
  timerStartRule: 'normal_countdown_from_round_start_dev',
  initialPlateCount: STORY33_INITIAL_PLATE_COUNT,
  initialPlateStationIds: STORY33_INITIAL_PLATE_STATION_IDS,
  initialContainerIds: STORY33_INITIAL_CONTAINER_IDS,
  mainFloor: STORY33_MAIN_FLOOR_DEV,
  floorRects: STORY33_FLOOR_RECTS_DEV,
  ovenAlcoves: STORY33_OVEN_ALCOVES_DEV,
  orbitPivot: STORY33_ORBIT_PIVOT_DEV,
  innerCrateOffsetsDev: STORY33_INNER_CRATE_OFFSETS_DEV,
  outerCrateOffsetsDev: STORY33_OUTER_CRATE_OFFSETS_DEV,
  innerOrbitRadiusDev: STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
  outerOrbitRadiusDev: STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV,
  innerMovingStationIds: STORY33_INNER_MOVING_STATION_IDS,
  outerMovingStationIds: STORY33_OUTER_MOVING_STATION_IDS,
  movingStationIds: STORY33_MOVING_STATION_IDS,
  orbitObservationDev: STORY33_ORBIT_OBSERVATION_DEV,
  movementBounds: STORY33_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY33_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY33_STATION_MODEL_TARGET_XZ_DEV,
  doubleSpanModelsDev: STORY33_DOUBLE_SPAN_MODELS_DEV
} as const;
