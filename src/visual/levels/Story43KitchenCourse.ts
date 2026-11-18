import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY43_BELT_SPEED_DEV,
  STORY43_BOARD_STATION_IDS,
  STORY43_CHASM_DEV,
  STORY43_CONVEYOR_POLICY_DEV,
  STORY43_CONVEYOR_SEGMENTS_DEV,
  STORY43_COURSE_ID,
  STORY43_CRATE_INGREDIENTS,
  STORY43_EXTINGUISHER_STAND_ID,
  STORY43_FLOOR_BELTS_DEV,
  STORY43_FLOOR_RECTS_DEV,
  STORY43_FLOOR_TOP_Y_DEV,
  STORY43_GEOMETRY_STATUS,
  STORY43_GRID_STEP_DEV,
  STORY43_HOB_STATION_IDS,
  STORY43_INITIAL_CONTAINER_IDS_DEV,
  STORY43_INITIAL_ORDER_RECIPE_IDS_DEV,
  STORY43_INITIAL_PAN_COUNT,
  STORY43_INITIAL_PLATE_COUNT,
  STORY43_MOVEMENT_BOUNDS_DEV,
  STORY43_OBSERVED_ORDER_RECIPE_IDS,
  STORY43_PLATE_RETURN_ID,
  STORY43_PLATE_RETURN_MODE,
  STORY43_RECIPE_IDS,
  STORY43_RECIPE_STATUS,
  STORY43_REQUIRES_WASH_ON_RETURN,
  STORY43_RETURN_DELAY_TICKS_DEV,
  STORY43_RETURN_STATUS,
  STORY43_ROUND_DURATION_SECONDS_DEV,
  STORY43_ROUTE_STATUS,
  STORY43_SERVING_STATION_ID,
  STORY43_SINK_ID,
  STORY43_SOURCE_METADATA,
  STORY43_SPAWN_STATUS,
  STORY43_STATION_HALF_GRID_DEV,
  STORY43_STATION_IDS,
  STORY43_STATION_MODEL_TARGET_XZ_DEV,
  STORY43_STATION_STATUS,
  STORY43_THROW_BOUNDS_DEV,
  STORY43_TIMER_STATUS,
  STORY43_TRASH_ID,
  STORY43_VIEW_BOUNDS_DEV,
  STORY43_WALKABLE_RECTS_DEV,
  STORY43_WASH_DURATION_TICKS_DEV
} from './Story43KitchenLayout';

export * from './Story43KitchenLayout';

export const STORY43_COURSE_TITLE_KO = '스토리 4-3 · 컨베이어 버거 주방';

export const STORY43_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY43_SERVING_STATION_ID]: [STORY43_STATION_HALF_GRID_DEV, STORY43_GRID_STEP_DEV],
  [STORY43_SINK_ID]: [STORY43_GRID_STEP_DEV, STORY43_STATION_HALF_GRID_DEV]
};

export const STORY43_DOUBLE_SPAN_MODELS_DEV = {
  [STORY43_SERVING_STATION_ID]: {
    spanX: STORY43_GRID_STEP_DEV,
    spanZ: STORY43_GRID_STEP_DEV * 2,
    rotationY: Math.PI / 2
  },
  [STORY43_SINK_ID]: {
    spanX: STORY43_GRID_STEP_DEV * 2,
    spanZ: STORY43_GRID_STEP_DEV,
    rotationY: Math.PI
  }
} as const;

export interface Story43StationSpecDev {
  readonly stationId: string;
  readonly labelKo: string;
  readonly role: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly x: number;
  readonly z: number;
  readonly workY: number;
  readonly rotationY: number;
  readonly colliderHalfX: number;
  readonly colliderHalfZ: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'hob':
      return 0.864;
    case 'serving_station':
      return 0.869;
    case 'sink':
      return 0.82;
    case 'counter':
    case 'ingredient_crate':
      return 0.8;
    case 'chopping_board':
    case 'return_station':
    case 'trash_bin':
      return 0.84;
    default:
      return 0.84;
  }
}

function station(
  stationId: string,
  labelKo: string,
  role: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  rotationY = 0,
  options: {
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  } = {}
): Story43StationSpecDev {
  const doubleSpan = STORY43_DOUBLE_SPAN_STATION_HALF_XZ_DEV[stationId];
  return {
    stationId,
    labelKo,
    role,
    simKind,
    equipmentKey,
    x,
    z,
    workY: workYFor(simKind),
    rotationY,
    colliderHalfX: doubleSpan?.[0] ?? STORY43_STATION_HALF_GRID_DEV,
    colliderHalfZ: doubleSpan?.[1] ?? STORY43_STATION_HALF_GRID_DEV,
    ...(options.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

export const STORY43_STATION_SPECS_DEV: readonly Story43StationSpecDev[] = [
  station(
    STORY43_SERVING_STATION_ID,
    '배식구',
    'visible serving window on the west wall',
    'serving_station',
    'serving',
    -5.25,
    -0.7,
    Math.PI / 2
  ),
  station(
    STORY43_STATION_IDS.crateBun,
    '버거 번 상자',
    'visible bun crate on the north counter',
    'ingredient_crate',
    'crate',
    -4.9,
    -1.75,
    0,
    { defaultCrateIngredientId: 'burger_bun' }
  ),
  station(
    STORY43_STATION_IDS.crateCheese,
    '치즈 상자',
    'visible cheese crate on the north counter',
    'ingredient_crate',
    'crate',
    -4.2,
    -1.75,
    0,
    { defaultCrateIngredientId: 'cheese' }
  ),
  station(
    STORY43_STATION_IDS.plate1,
    '접시 작업대 1',
    'visible clean plate on the north counter',
    'counter',
    'counter',
    -3.5,
    -1.75,
    0,
    { initialContainer: { containerId: 'plate_1', kind: 'plate' } }
  ),
  station(
    STORY43_STATION_IDS.plate2,
    '접시 작업대 2',
    'visible clean plate on the north counter',
    'counter',
    'counter',
    -2.8,
    -1.75,
    0,
    { initialContainer: { containerId: 'plate_2', kind: 'plate' } }
  ),
  station(
    STORY43_STATION_IDS.plate3,
    '접시 작업대 3',
    'visible clean plate on the north counter',
    'counter',
    'counter',
    -2.1,
    -1.75,
    0,
    { initialContainer: { containerId: 'plate_3', kind: 'plate' } }
  ),
  station('s43_north_counter_1', '빈 작업대', 'DEV empty north counter', 'counter', 'counter', -1.4, -1.75, 0),
  station('s43_north_counter_2', '빈 작업대', 'DEV empty north counter', 'counter', 'counter', -0.7, -1.75, 0),
  station(
    STORY43_STATION_IDS.crateBeef,
    '소고기 상자',
    'visible beef crate on the south counter',
    'ingredient_crate',
    'crate',
    -4.9,
    1.75,
    Math.PI,
    { defaultCrateIngredientId: 'beef' }
  ),
  station(
    STORY43_STATION_IDS.crateLettuce,
    '양상추 상자',
    'visible lettuce crate on the south counter',
    'ingredient_crate',
    'crate',
    -4.2,
    1.75,
    Math.PI,
    { defaultCrateIngredientId: 'lettuce' }
  ),
  station('s43_south_counter_1', '빈 작업대', 'DEV empty south counter', 'counter', 'counter', -3.5, 1.75, Math.PI),
  station(
    STORY43_SINK_ID,
    '싱크대',
    'visible double sink on the south counter',
    'sink',
    'sink',
    -2.45,
    1.75,
    Math.PI
  ),
  station('s43_south_counter_2', '빈 작업대', 'DEV empty south counter', 'counter', 'counter', -1.4, 1.75, Math.PI),
  station('s43_south_counter_3', '빈 작업대', 'DEV empty south counter', 'counter', 'counter', -0.7, 1.75, Math.PI),
  station(
    STORY43_HOB_STATION_IDS[0],
    '팬 화구 1',
    'visible pan hob on the central peninsular counter',
    'hob',
    'pan_hob',
    -0.35,
    1.05,
    Math.PI,
    { initialContainer: { containerId: 'pan_1', kind: 'pan' } }
  ),
  station(
    STORY43_HOB_STATION_IDS[1],
    '팬 화구 2',
    'visible pan hob on the central peninsular counter',
    'hob',
    'pan_hob',
    0.35,
    1.05,
    Math.PI,
    { initialContainer: { containerId: 'pan_2', kind: 'pan' } }
  ),
  station(
    STORY43_BOARD_STATION_IDS[0],
    '도마 1',
    'visible chopping board on the right kitchen west bank',
    'chopping_board',
    'chopping_board',
    2.45,
    -1.4,
    Math.PI / 2
  ),
  station('s43_right_west_counter_1', '빈 작업대', 'DEV right west-bank counter', 'counter', 'counter', 2.45, -0.7, Math.PI / 2),
  station('s43_right_west_counter_2', '빈 작업대', 'DEV right west-bank counter', 'counter', 'counter', 2.45, 0, Math.PI / 2),
  station('s43_right_west_counter_3', '빈 작업대', 'DEV right west-bank counter', 'counter', 'counter', 2.45, 0.7, Math.PI / 2),
  station(
    STORY43_TRASH_ID,
    '쓰레기통',
    'green-framed bin candidate at the lower left of the right kitchen',
    'trash_bin',
    'counter',
    2.45,
    1.4,
    Math.PI / 2
  ),
  station(
    STORY43_EXTINGUISHER_STAND_ID,
    '붉은 소화기 거치대 (DEV · 기능 미확인)',
    'red extinguisher candidate on the right east bank',
    'counter',
    'counter',
    5.25,
    -1.4,
    -Math.PI / 2
  ),
  station(
    STORY43_PLATE_RETURN_ID,
    '접시 반환대 (DEV · 세척 필요 가정)',
    'purple return pad with white plate on the right east bank',
    'return_station',
    'return',
    5.25,
    -0.7,
    -Math.PI / 2
  ),
  station(
    STORY43_BOARD_STATION_IDS[1],
    '도마 2',
    'visible chopping board on the right east bank',
    'chopping_board',
    'chopping_board',
    5.25,
    0,
    -Math.PI / 2
  ),
  station('s43_right_east_counter_1', '빈 작업대', 'DEV right east-bank counter', 'counter', 'counter', 5.25, 0.7, -Math.PI / 2),
  station('s43_right_east_counter_2', '빈 작업대', 'DEV right east-bank counter', 'counter', 'counter', 5.25, 1.4, -Math.PI / 2)
];

function placementFromSpec(spec: Story43StationSpecDev): Kitchen34StationPlacement {
  const position: Vec3Tuple = [spec.x, STORY43_FLOOR_TOP_Y_DEV, spec.z];
  const workPoint: Vec3Tuple = [spec.x, spec.workY, spec.z];
  return {
    stationId: spec.stationId,
    labelKo: spec.labelKo,
    simKind: spec.simKind,
    equipmentKey: spec.equipmentKey,
    position,
    workPoint,
    rotationY: spec.rotationY,
    ...(spec.defaultCrateIngredientId
      ? { defaultCrateIngredientId: spec.defaultCrateIngredientId }
      : {}),
    ...(spec.initialContainer ? { initialContainer: spec.initialContainer } : {})
  };
}

export const STORY43_STATIONS: readonly Kitchen34StationPlacement[] =
  STORY43_STATION_SPECS_DEV.map(placementFromSpec);

function stationCollider(spec: Story43StationSpecDev): StaticBoxXZ {
  return {
    id: spec.stationId,
    minX: Number((spec.x - spec.colliderHalfX).toFixed(4)),
    maxX: Number((spec.x + spec.colliderHalfX).toFixed(4)),
    minZ: Number((spec.z - spec.colliderHalfZ).toFixed(4)),
    maxZ: Number((spec.z + spec.colliderHalfZ).toFixed(4))
  };
}

export const STORY43_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY43_STATION_SPECS_DEV.map(stationCollider);

export const STORY43_CHASM_COLLIDER_DEV: StaticBoxXZ = {
  id: STORY43_CHASM_DEV.id,
  minX: STORY43_CHASM_DEV.minX,
  maxX: STORY43_CHASM_DEV.maxX,
  minZ: STORY43_CHASM_DEV.minZ,
  maxZ: STORY43_CHASM_DEV.maxZ
};

export const STORY43_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY43_STATION_COLLISION_BOXES_DEV,
  STORY43_CHASM_COLLIDER_DEV
];

export function isStory43CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= STORY43_MOVEMENT_BOUNDS_DEV.minX &&
    x <= STORY43_MOVEMENT_BOUNDS_DEV.maxX &&
    z >= STORY43_MOVEMENT_BOUNDS_DEV.minZ &&
    z <= STORY43_MOVEMENT_BOUNDS_DEV.maxZ &&
    STORY43_WALKABLE_RECTS_DEV.some(
      (rect) => x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ
    )
  );
}

export interface Story43SpawnPoseDev {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const STORY43_SPAWN_POSES_DEV: readonly Story43SpawnPoseDev[] = [
  { id: 's43_spawn_1', x: -4.2, y: STORY43_FLOOR_TOP_Y_DEV, z: -0.35, yaw: 0 },
  { id: 's43_spawn_2', x: -2.8, y: STORY43_FLOOR_TOP_Y_DEV, z: -0.35, yaw: 0 },
  { id: 's43_spawn_3', x: 3.85, y: STORY43_FLOOR_TOP_Y_DEV, z: -0.35, yaw: 0 },
  { id: 's43_spawn_4', x: 3.85, y: STORY43_FLOOR_TOP_Y_DEV, z: 0.7, yaw: Math.PI }
];

export function getStory43SpawnForIndex(index: number): Story43SpawnPoseDev {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  return STORY43_SPAWN_POSES_DEV[safeIndex % STORY43_SPAWN_POSES_DEV.length];
}

export function getStory43CourseSpawnPose(actorId: string): Story43SpawnPoseDev {
  const match = /(\d+)$/.exec(actorId);
  const slotIndex = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory43SpawnForIndex(slotIndex);
}

export const STORY43_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [5.25, -1.4];
export const STORY43_EXT_SLOT_DEV = {
  stationId: STORY43_EXTINGUISHER_STAND_ID,
  worldXZ: STORY43_EXTINGUISHER_STAND_XZ_DEV,
  worldPose: {
    x: STORY43_EXTINGUISHER_STAND_XZ_DEV[0],
    y: STORY43_FLOOR_TOP_Y_DEV,
    z: STORY43_EXTINGUISHER_STAND_XZ_DEV[1],
    workY: STORY43_FLOOR_TOP_Y_DEV + 0.8
  },
  status: 'unconfirmed_red_prop',
  note: 'Red cylinder on the right east bank; extinguisher role is inferred DEV.'
} as const;

export const STORY43_WASHING_POLICY_DEV = {
  policyId: 'dev.story43_dirty_return_wash.v1',
  requiresWashOnReturn: STORY43_REQUIRES_WASH_ON_RETURN,
  plateReturnId: STORY43_PLATE_RETURN_ID,
  sinkStationId: STORY43_SINK_ID,
  washDurationTicksDev: STORY43_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY43_RETURN_DELAY_TICKS_DEV,
  plateReturnMode: STORY43_PLATE_RETURN_MODE,
  status: STORY43_RETURN_STATUS
} as const;

export const STORY43_TIMER_POLICY_DEV = {
  durationSecondsDev: STORY43_ROUND_DURATION_SECONDS_DEV,
  observedSamples: ['02:41', '01:53', '03:58'],
  startRule: 'normal_round_countdown_dev',
  status: STORY43_TIMER_STATUS
} as const;

export const STORY43_INITIAL_ORDER_STATUS =
  'The 03:58 still shows two basic burger tickets; that pair is authored DEV as the opening queue. Other stills show basic, cheese, and cheese-lettuce tickets, but the full initial queue and per-player-count weights are unmeasured.' as const;

export const STORY43_PLATE_STACKS_DEV = {
  visiblePlatesObserved: STORY43_INITIAL_PLATE_COUNT,
  authoredPlateIdentities: 3,
  stackSizePerLocation: 1,
  status:
    'Three clean plates are visible on the north counter. The exact opening stack size across player counts is unmeasured DEV.'
} as const;

export const STORY43_COURSE_METADATA = {
  courseId: STORY43_COURSE_ID,
  titleKo: STORY43_COURSE_TITLE_KO,
  source: STORY43_SOURCE_METADATA,
  recipeIds: STORY43_RECIPE_IDS,
  observedOrderRecipeIds: STORY43_OBSERVED_ORDER_RECIPE_IDS,
  initialOrderRecipeIdsDev: STORY43_INITIAL_ORDER_RECIPE_IDS_DEV,
  crateIngredients: STORY43_CRATE_INGREDIENTS,
  initialContainerIds: STORY43_INITIAL_CONTAINER_IDS_DEV,
  initialPlateCount: STORY43_INITIAL_PLATE_COUNT,
  initialPanCount: STORY43_INITIAL_PAN_COUNT,
  servingStationId: STORY43_SERVING_STATION_ID,
  plateReturnId: STORY43_PLATE_RETURN_ID,
  sinkId: STORY43_SINK_ID,
  trashId: STORY43_TRASH_ID,
  extinguisherStandId: STORY43_EXTINGUISHER_STAND_ID,
  hobStationIds: STORY43_HOB_STATION_IDS,
  boardStationIds: STORY43_BOARD_STATION_IDS,
  stationStatus: STORY43_STATION_STATUS,
  recipeStatus: STORY43_RECIPE_STATUS,
  geometryStatus: STORY43_GEOMETRY_STATUS,
  routeStatus: STORY43_ROUTE_STATUS,
  returnStatus: STORY43_RETURN_STATUS,
  spawnStatus: STORY43_SPAWN_STATUS,
  timerStatus: STORY43_TIMER_STATUS,
  initialOrderStatus: STORY43_INITIAL_ORDER_STATUS,
  plateStacksDev: STORY43_PLATE_STACKS_DEV,
  extSlotDev: STORY43_EXT_SLOT_DEV,
  washingPolicyDev: STORY43_WASHING_POLICY_DEV,
  timerPolicyDev: STORY43_TIMER_POLICY_DEV,
  roundDurationSecondsDev: STORY43_ROUND_DURATION_SECONDS_DEV,
  gridStepDev: STORY43_GRID_STEP_DEV,
  stationTargetModelXZDev: STORY43_STATION_MODEL_TARGET_XZ_DEV,
  movementBounds: STORY43_MOVEMENT_BOUNDS_DEV,
  throwBounds: STORY43_THROW_BOUNDS_DEV,
  viewBounds: STORY43_VIEW_BOUNDS_DEV,
  floorRectsDev: STORY43_FLOOR_RECTS_DEV,
  walkableRectsDev: STORY43_WALKABLE_RECTS_DEV,
  chasmDev: STORY43_CHASM_DEV,
  conveyorPolicyDev: STORY43_CONVEYOR_POLICY_DEV,
  conveyorSegmentsDev: STORY43_CONVEYOR_SEGMENTS_DEV,
  floorBeltsDev: STORY43_FLOOR_BELTS_DEV,
  beltSpeedDev: STORY43_BELT_SPEED_DEV,
  doubleSpanModelsDev: STORY43_DOUBLE_SPAN_MODELS_DEV,
  stations: STORY43_STATIONS,
  stationSpecsDev: STORY43_STATION_SPECS_DEV,
  collisionBoxesDev: STORY43_COLLISION_BOXES_DEV,
  spawnPosesDev: STORY43_SPAWN_POSES_DEV
} as const;

export const STORY43_COURSE_PRESET_FRAGMENT_DEV = {
  courseId: STORY43_COURSE_ID,
  titleKo: STORY43_COURSE_TITLE_KO,
  recipeIds: STORY43_RECIPE_IDS,
  crateIngredients: STORY43_CRATE_INGREDIENTS,
  initialContainerIds: STORY43_INITIAL_CONTAINER_IDS_DEV,
  initialOrderRecipeIdsDev: STORY43_INITIAL_ORDER_RECIPE_IDS_DEV,
  stations: STORY43_STATIONS,
  stationSpecsDev: STORY43_STATION_SPECS_DEV,
  collisionBoxesDev: STORY43_COLLISION_BOXES_DEV,
  walkableRectsDev: STORY43_WALKABLE_RECTS_DEV,
  floorBeltsDev: STORY43_FLOOR_BELTS_DEV,
  conveyorSegmentsDev: STORY43_CONVEYOR_SEGMENTS_DEV,
  conveyorPolicyDev: STORY43_CONVEYOR_POLICY_DEV,
  washingPolicyDev: STORY43_WASHING_POLICY_DEV,
  timerPolicyDev: STORY43_TIMER_POLICY_DEV,
  spawnPosesDev: STORY43_SPAWN_POSES_DEV,
  metadata: STORY43_COURSE_METADATA
} as const;
