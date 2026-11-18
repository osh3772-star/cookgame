/** Pure course data for Story 4-4 ("스토리 4-4 · 늪지 사원 튀김 주방"). Geometry, offsets, and durations are DEV values. */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY44_AREA_OFFSETS_DEV,
  STORY44_BRIDGE_IDS,
  STORY44_BRIDGE_RECTS_DEV,
  STORY44_CANDIDATE_FRIED_RECIPE_IDS,
  STORY44_COURSE_ID,
  STORY44_CRATE_INGREDIENTS,
  STORY44_CRATE_INGREDIENT_STATUS,
  STORY44_EXTINGUISHER_STATUS,
  STORY44_FLOOR_RECTS_DEV,
  STORY44_FLOOR_TOP_Y_DEV,
  STORY44_GAMEPLAY_TIMER_SAMPLES,
  STORY44_GRID_STEP_DEV,
  STORY44_INITIAL_CONTAINER_IDS,
  STORY44_INITIAL_FRY_BASKET_COUNT,
  STORY44_INITIAL_ORDER_RECIPE_IDS,
  STORY44_INITIAL_PLATE_COUNT,
  STORY44_LOCAL_FLOOR_RECTS_DEV,
  STORY44_MOVEMENT_BOUNDS_DEV,
  STORY44_OBSERVED_ORDER_RECIPE_IDS,
  STORY44_PLATE_STACKS_DEV,
  STORY44_RECIPE_IDS,
  STORY44_RECIPE_STATUS,
  STORY44_RIVER_HAZARD_ZONES_DEV,
  STORY44_ROUND_DURATION_POLICY_STATUS,
  STORY44_ROUND_DURATION_SECONDS_OBSERVED,
  STORY44_SLIDING_BANKS_DEV,
  STORY44_SLIDING_BANK_IDS,
  STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV,
  STORY44_SLIDING_BANK_SHIFTED_OFFSETS_DEV,
  STORY44_SOURCE_METADATA,
  STORY44_STAR_THRESHOLDS_2P_OBSERVED,
  STORY44_STATION_HALF_GRID_DEV,
  STORY44_STATION_IDS,
  STORY44_STATION_MODEL_TARGET_XZ_DEV,
  STORY44_THROW_BOUNDS_DEV,
  STORY44_VIEW_BOUNDS_DEV,
  type Story44KitchenSide,
  type Story44SlidingBankId
} from './Story44KitchenLayout';

export * from './Story44KitchenLayout';

export const STORY44_COURSE_TITLE_KO = '스토리 4-4 · 늪지 사원 튀김 주방';

export const STORY44_TIMER_POLICY = {
  durationSecondsObserved: STORY44_ROUND_DURATION_SECONDS_OBSERVED,
  startRule: 'normal_round_countdown',
  gameplaySamples: STORY44_GAMEPLAY_TIMER_SAMPLES,
  status: STORY44_ROUND_DURATION_POLICY_STATUS
} as const;

export const STORY44_WASHING_POLICY = {
  requiredObserved: true,
  dirtyPlateReturnSide: 'rightKitchen' as Story44KitchenSide,
  washSinkSide: 'leftKitchen' as Story44KitchenSide,
  washDurationTicksDev: 2,
  returnDelayTicksDev: 4,
  status:
    'Double-span sink observed on leftKitchen north wall; dirty plate return inferred beside rightKitchen south hatch; wash and return timings unmeasured DEV'
} as const;

const HALF_GRID = STORY44_STATION_HALF_GRID_DEV;
const DOUBLE_SPAN_HALF_GRID = STORY44_GRID_STEP_DEV;

export const STORY44_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY44_STATION_IDS.leftKitchen.sink]: [DOUBLE_SPAN_HALF_GRID, HALF_GRID],
  [STORY44_STATION_IDS.rightKitchen.servingHatch]: [DOUBLE_SPAN_HALF_GRID, HALF_GRID]
};

export const STORY44_DOUBLE_SPAN_MODELS_DEV = {
  [STORY44_STATION_IDS.leftKitchen.sink]: {
    spanX: STORY44_GRID_STEP_DEV * 2,
    spanZ: STORY44_GRID_STEP_DEV,
    rotationY: 0
  },
  [STORY44_STATION_IDS.rightKitchen.servingHatch]: {
    spanX: STORY44_GRID_STEP_DEV * 2,
    spanZ: STORY44_GRID_STEP_DEV,
    rotationY: Math.PI
  }
} as const;

export interface Story44LocalStationSpec {
  readonly stationId: string;
  readonly kitchenSide: Story44KitchenSide;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly localX: number;
  readonly localZ: number;
  readonly workY: number;
  readonly rotationY: number;
  readonly colliderHalfX: number;
  readonly colliderHalfZ: number;
  readonly slidingBankId?: Story44SlidingBankId;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function defaultWorkYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'deep_fryer':
      return 0.827;
    case 'serving_station':
      return 0.869;
    case 'sink':
      return 0.82;
    case 'chopping_board':
    case 'return_station':
      return 0.84;
    default:
      return 0.8;
  }
}

function localStation(
  kitchenSide: Story44KitchenSide,
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  localX: number,
  localZ: number,
  rotationY = 0,
  options: {
    readonly colliderHalfX?: number;
    readonly colliderHalfZ?: number;
    readonly slidingBankId?: Story44SlidingBankId;
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  } = {}
): Story44LocalStationSpec {
  const doubleSpan = STORY44_DOUBLE_SPAN_STATION_HALF_XZ_DEV[stationId];
  return {
    stationId,
    kitchenSide,
    labelKo,
    simKind,
    equipmentKey,
    localX,
    localZ,
    workY: defaultWorkYFor(simKind),
    rotationY,
    colliderHalfX: options.colliderHalfX ?? doubleSpan?.[0] ?? HALF_GRID,
    colliderHalfZ: options.colliderHalfZ ?? doubleSpan?.[1] ?? HALF_GRID,
    ...(options.slidingBankId ? { slidingBankId: options.slidingBankId } : {}),
    ...(options.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

function counter(
  kitchenSide: Story44KitchenSide,
  stationId: string,
  labelKo: string,
  localX: number,
  localZ: number,
  rotationY = 0,
  options: {
    readonly slidingBankId?: Story44SlidingBankId;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  } = {}
): Story44LocalStationSpec {
  return localStation(
    kitchenSide,
    stationId,
    labelKo,
    'counter',
    'counter',
    localX,
    localZ,
    rotationY,
    options
  );
}

const leftKitchenStations: readonly Story44LocalStationSpec[] = [
  localStation(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.northWestTrash,
    '좌측 쓰레기통 (추정)',
    'trash_bin',
    'counter',
    -1.75,
    -3.15,
    0
  ),
  counter('leftKitchen', STORY44_STATION_IDS.leftKitchen.northCounter, '좌측 상단 작업대', -1.05, -3.15, 0),
  localStation(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.fryerOne,
    '튀김기 1 (추정)',
    'deep_fryer',
    'deep_fryer',
    -0.35,
    -3.15,
    0,
    { initialContainer: { containerId: 'fry_basket_1', kind: 'fry_basket' } }
  ),
  localStation(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.sink,
    '싱크대·건조대',
    'sink',
    'sink',
    0.7,
    -3.15,
    0
  ),
  localStation(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.board,
    '좌측 도마',
    'chopping_board',
    'chopping_board',
    -0.35,
    -0.35,
    0
  ),
  counter(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.bankCounterOne,
    '좌측 이동 접시 작업대 1',
    STORY44_SLIDING_BANKS_DEV.leftBank.localX,
    STORY44_SLIDING_BANKS_DEV.leftBank.homeLocalZCenters[0],
    Math.PI / 2,
    {
      slidingBankId: STORY44_SLIDING_BANK_IDS.leftBank,
      initialContainer: { containerId: 'plate_1', kind: 'plate' }
    }
  ),
  counter(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.bankCounterTwo,
    '좌측 이동 작업대 2',
    STORY44_SLIDING_BANKS_DEV.leftBank.localX,
    STORY44_SLIDING_BANKS_DEV.leftBank.homeLocalZCenters[1],
    Math.PI / 2,
    { slidingBankId: STORY44_SLIDING_BANK_IDS.leftBank }
  ),
  counter(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.southWestCounter,
    '좌측 하단 코너 작업대',
    -1.75,
    3.15,
    Math.PI
  ),
  localStation(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.potatoCrate,
    '감자 상자 (추정)',
    'ingredient_crate',
    'crate',
    -1.05,
    3.15,
    Math.PI,
    { defaultCrateIngredientId: 'potato' }
  ),
  counter(
    'leftKitchen',
    STORY44_STATION_IDS.leftKitchen.southCounter,
    '좌측 하단 작업대',
    -0.35,
    3.15,
    Math.PI
  )
];

const rightKitchenStations: readonly Story44LocalStationSpec[] = [
  localStation(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.fryerTwo,
    '튀김기 2',
    'deep_fryer',
    'deep_fryer',
    -1.05,
    -3.15,
    0,
    { initialContainer: { containerId: 'fry_basket_2', kind: 'fry_basket' } }
  ),
  localStation(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.chickenCrate,
    '닭고기 상자 (추정)',
    'ingredient_crate',
    'crate',
    -0.35,
    -3.15,
    0,
    { defaultCrateIngredientId: 'chicken' }
  ),
  counter('rightKitchen', STORY44_STATION_IDS.rightKitchen.northCounter, '우측 상단 작업대', 0.35, -3.15, 0),
  localStation(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.northEastTrash,
    '우측 쓰레기통 (추정)',
    'trash_bin',
    'counter',
    1.75,
    -3.15,
    0
  ),
  localStation(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.board,
    '우측 도마',
    'chopping_board',
    'chopping_board',
    0.35,
    0.35,
    0
  ),
  counter(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.bankCounterOne,
    '우측 이동 접시 작업대 1',
    STORY44_SLIDING_BANKS_DEV.rightBank.localX,
    STORY44_SLIDING_BANKS_DEV.rightBank.homeLocalZCenters[0],
    -Math.PI / 2,
    {
      slidingBankId: STORY44_SLIDING_BANK_IDS.rightBank,
      initialContainer: { containerId: 'plate_2', kind: 'plate' }
    }
  ),
  counter(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.bankCounterTwo,
    '우측 이동 접시 작업대 2',
    STORY44_SLIDING_BANKS_DEV.rightBank.localX,
    STORY44_SLIDING_BANKS_DEV.rightBank.homeLocalZCenters[1],
    -Math.PI / 2,
    {
      slidingBankId: STORY44_SLIDING_BANK_IDS.rightBank,
      initialContainer: { containerId: 'plate_3', kind: 'plate' }
    }
  ),
  localStation(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.dirtyPlateReturn,
    '더러운 접시 반환대 (추정)',
    'return_station',
    'return',
    -1.05,
    3.15,
    Math.PI
  ),
  localStation(
    'rightKitchen',
    STORY44_STATION_IDS.rightKitchen.servingHatch,
    '배식구 (추정)',
    'serving_station',
    'serving',
    0,
    3.15,
    Math.PI
  ),
  counter('rightKitchen', STORY44_STATION_IDS.rightKitchen.southCounter, '우측 하단 작업대', 1.05, 3.15, Math.PI)
];

export const STORY44_LEFT_KITCHEN_LOCAL_STATIONS_DEV: readonly Story44LocalStationSpec[] =
  leftKitchenStations;
export const STORY44_RIGHT_KITCHEN_LOCAL_STATIONS_DEV: readonly Story44LocalStationSpec[] =
  rightKitchenStations;
export const STORY44_LOCAL_STATIONS_BY_KITCHEN_DEV: Readonly<
  Record<Story44KitchenSide, readonly Story44LocalStationSpec[]>
> = {
  leftKitchen: STORY44_LEFT_KITCHEN_LOCAL_STATIONS_DEV,
  rightKitchen: STORY44_RIGHT_KITCHEN_LOCAL_STATIONS_DEV
};

export const STORY44_ALL_LOCAL_STATIONS_DEV: readonly Story44LocalStationSpec[] = [
  ...leftKitchenStations,
  ...rightKitchenStations
];

export const STORY44_MOVING_STATION_IDS: readonly string[] = [
  ...STORY44_SLIDING_BANKS_DEV.leftBank.stationIds,
  ...STORY44_SLIDING_BANKS_DEV.rightBank.stationIds
];
const MOVING_STATION_ID_SET = new Set<string>(STORY44_MOVING_STATION_IDS);

function stationWorldXZ(
  station: Story44LocalStationSpec,
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>>
): { readonly x: number; readonly z: number } {
  const round = (n: number) => Number(n.toFixed(4));
  const areaOffset = STORY44_AREA_OFFSETS_DEV[station.kitchenSide];
  const deltaZ = station.slidingBankId ? bankOffsetsZ[station.slidingBankId] : 0;
  return {
    x: round(areaOffset.x + station.localX),
    z: round(areaOffset.z + station.localZ + deltaZ)
  };
}

function worldStation(
  station: Story44LocalStationSpec,
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
): Kitchen34StationPlacement {
  const { x, z } = stationWorldXZ(station, bankOffsetsZ);
  const y = STORY44_FLOOR_TOP_Y_DEV;
  const position: Vec3Tuple = [x, y, z];
  const workPoint: Vec3Tuple = [x, Number((y + station.workY).toFixed(4)), z];
  return {
    stationId: station.stationId,
    labelKo: station.labelKo,
    simKind: station.simKind,
    equipmentKey: station.equipmentKey,
    position,
    workPoint,
    rotationY: station.rotationY,
    ...(station.defaultCrateIngredientId
      ? { defaultCrateIngredientId: station.defaultCrateIngredientId }
      : {}),
    ...(station.initialContainer ? { initialContainer: station.initialContainer } : {})
  };
}

function worldCollider(
  station: Story44LocalStationSpec,
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
): StaticBoxXZ {
  const round = (n: number) => Number(n.toFixed(4));
  const { x, z } = stationWorldXZ(station, bankOffsetsZ);
  return {
    id: station.stationId,
    minX: round(x - station.colliderHalfX),
    maxX: round(x + station.colliderHalfX),
    minZ: round(z - station.colliderHalfZ),
    maxZ: round(z + station.colliderHalfZ)
  };
}

export function story44StationsAt(
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
): Kitchen34StationPlacement[] {
  return STORY44_ALL_LOCAL_STATIONS_DEV.map((station) => worldStation(station, bankOffsetsZ));
}

export function story44CollidersAt(
  bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> = STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
): StaticBoxXZ[] {
  return STORY44_ALL_LOCAL_STATIONS_DEV.map((station) => worldCollider(station, bankOffsetsZ));
}

export const STORY44_STATIONS_DEV: readonly Kitchen34StationPlacement[] = story44StationsAt();
export const STORY44_FIXED_STATIONS_DEV: readonly Kitchen34StationPlacement[] =
  STORY44_ALL_LOCAL_STATIONS_DEV.filter((s) => !MOVING_STATION_ID_SET.has(s.stationId)).map((s) =>
    worldStation(s)
  );
export const STORY44_MOVING_STATIONS_HOME_DEV: readonly Kitchen34StationPlacement[] =
  STORY44_ALL_LOCAL_STATIONS_DEV.filter((s) => MOVING_STATION_ID_SET.has(s.stationId)).map((s) =>
    worldStation(s)
  );

export const STORY44_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = story44CollidersAt();
export const STORY44_FIXED_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY44_ALL_LOCAL_STATIONS_DEV.filter((s) => !MOVING_STATION_ID_SET.has(s.stationId)).map((s) =>
    worldCollider(s)
  );
export const STORY44_MOVING_COLLISION_BOXES_HOME_DEV: readonly StaticBoxXZ[] =
  STORY44_ALL_LOCAL_STATIONS_DEV.filter((s) => MOVING_STATION_ID_SET.has(s.stationId)).map((s) =>
    worldCollider(s)
  );

export interface Story44LocalSpawnPose {
  readonly kitchenSide: Story44KitchenSide;
  readonly localX: number;
  readonly localZ: number;
  readonly yaw: number;
}

export interface Story44SpawnPose {
  readonly kitchenSide: Story44KitchenSide;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/**
 * Slots 0-1 reflect the two starting chef bays observed in `preview-1.jpg` (`leftKitchen` & `rightKitchen`);
 * slots 2-3 add 3P-4P co-op south bay DEV spawns.
 */
export const STORY44_SPAWN_POSES_LOCAL_DEV: readonly Story44LocalSpawnPose[] = [
  { kitchenSide: 'leftKitchen', localX: 0.35, localZ: -1.05, yaw: Math.PI / 2 },
  { kitchenSide: 'rightKitchen', localX: -0.35, localZ: -1.05, yaw: -Math.PI / 2 },
  { kitchenSide: 'leftKitchen', localX: 0.35, localZ: 1.05, yaw: Math.PI / 2 },
  { kitchenSide: 'rightKitchen', localX: -0.35, localZ: 1.05, yaw: -Math.PI / 2 }
];

export function getStory44SpawnForIndex(index: number): Story44SpawnPose {
  const safeIndex = Number.isFinite(index)
    ? Math.max(0, Math.floor(index)) % STORY44_SPAWN_POSES_LOCAL_DEV.length
    : 0;
  const local = STORY44_SPAWN_POSES_LOCAL_DEV[safeIndex];
  const offset = STORY44_AREA_OFFSETS_DEV[local.kitchenSide];
  return {
    kitchenSide: local.kitchenSide,
    x: Number((offset.x + local.localX).toFixed(4)),
    y: STORY44_FLOOR_TOP_Y_DEV,
    z: Number((offset.z + local.localZ).toFixed(4)),
    yaw: local.yaw
  };
}

export function getStory44CourseSpawnPose(actorId: string): Story44SpawnPose {
  const match = /(\d+)$/.exec(actorId);
  const slotIndex = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory44SpawnForIndex(slotIndex);
}

export const STORY44_SPAWN_POSES_DEV: readonly Story44SpawnPose[] = [
  getStory44SpawnForIndex(0),
  getStory44SpawnForIndex(1),
  getStory44SpawnForIndex(2),
  getStory44SpawnForIndex(3)
];

export const STORY44_COURSE_METADATA = {
  courseId: STORY44_COURSE_ID,
  titleKo: STORY44_COURSE_TITLE_KO,
  observedOrderRecipeIds: STORY44_OBSERVED_ORDER_RECIPE_IDS,
  candidateFriedRecipeIds: STORY44_CANDIDATE_FRIED_RECIPE_IDS,
  recipeIds: STORY44_RECIPE_IDS,
  initialOrderRecipeIds: STORY44_INITIAL_ORDER_RECIPE_IDS,
  recipeStatus: STORY44_RECIPE_STATUS,
  crateIngredients: STORY44_CRATE_INGREDIENTS,
  crateIngredientStatus: STORY44_CRATE_INGREDIENT_STATUS,
  stationIds: STORY44_STATION_IDS,
  stationsDev: STORY44_STATIONS_DEV,
  fixedStationsDev: STORY44_FIXED_STATIONS_DEV,
  movingStationsHomeDev: STORY44_MOVING_STATIONS_HOME_DEV,
  movingStationIds: STORY44_MOVING_STATION_IDS,
  collisionBoxesDev: STORY44_COLLISION_BOXES_DEV,
  fixedCollisionBoxesDev: STORY44_FIXED_COLLISION_BOXES_DEV,
  movingCollisionBoxesHomeDev: STORY44_MOVING_COLLISION_BOXES_HOME_DEV,
  localStationsByKitchenDev: STORY44_LOCAL_STATIONS_BY_KITCHEN_DEV,
  doubleSpanStationHalfXZDev: STORY44_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  doubleSpanModelsDev: STORY44_DOUBLE_SPAN_MODELS_DEV,
  slidingBankIds: STORY44_SLIDING_BANK_IDS,
  slidingBanksDev: STORY44_SLIDING_BANKS_DEV,
  slidingBankInitialOffsetsDev: STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV,
  slidingBankShiftedOffsetsDev: STORY44_SLIDING_BANK_SHIFTED_OFFSETS_DEV,
  bridgeIds: STORY44_BRIDGE_IDS,
  bridgeRectsDev: STORY44_BRIDGE_RECTS_DEV,
  riverHazardZonesDev: STORY44_RIVER_HAZARD_ZONES_DEV,
  localFloorRectsDev: STORY44_LOCAL_FLOOR_RECTS_DEV,
  floorRectsDev: STORY44_FLOOR_RECTS_DEV,
  movementBoundsDev: STORY44_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY44_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY44_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY44_STATION_MODEL_TARGET_XZ_DEV,
  initialContainerIds: STORY44_INITIAL_CONTAINER_IDS,
  initialFryBasketCount: STORY44_INITIAL_FRY_BASKET_COUNT,
  initialPlateCount: STORY44_INITIAL_PLATE_COUNT,
  plateStacksDev: STORY44_PLATE_STACKS_DEV,
  spawnPosesDev: STORY44_SPAWN_POSES_DEV,
  timer: STORY44_TIMER_POLICY,
  washing: STORY44_WASHING_POLICY,
  starThresholds2pObserved: STORY44_STAR_THRESHOLDS_2P_OBSERVED,
  extinguisherStatus: STORY44_EXTINGUISHER_STATUS,
  source: STORY44_SOURCE_METADATA
} as const;
