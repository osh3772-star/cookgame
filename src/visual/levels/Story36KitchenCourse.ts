/** Story 3-6 station data in stable north/south/supply local groups. All dimensions are DEV. */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY36_COURSE_ID,
  STORY36_CRATE_INGREDIENTS,
  STORY36_GAMEPLAY_TIMER_SAMPLES,
  STORY36_GRID_STEP_DEV,
  STORY36_GROUP_IDS,
  STORY36_PLATE_RETURN_POLICY_DEV,
  STORY36_INITIAL_CONTAINER_IDS,
  STORY36_INITIAL_ORDER_RECIPE_IDS,
  STORY36_INITIAL_PAN_COUNT,
  STORY36_INITIAL_PLATE_COUNT,
  STORY36_INITIAL_POT_COUNT,
  STORY36_INITIAL_WORLD_FLOOR_RECTS_DEV,
  STORY36_INITIAL_WORLD_OFFSETS_DEV,
  STORY36_MOVEMENT_BOUNDS_DEV,
  STORY36_MOVEMENT_BOUNDS_STATUS_DEV,
  STORY36_READY_TIMER_SECONDS_OBSERVED,
  STORY36_RECIPE_IDS,
  STORY36_RECIPE_STATUS,
  STORY36_RED_PROP_MARKER_ID,
  STORY36_RED_PROP_MARKER_LOCAL_DEV,
  STORY36_ROUND_DURATION_POLICY_SECONDS_DEV,
  STORY36_ROUND_DURATION_POLICY_STATUS,
  STORY36_SOURCE_METADATA,
  STORY36_STATION_IDS,
  STORY36_STATION_MODEL_TARGET_XZ_DEV,
  STORY36_VIEW_BOUNDS_DEV,
  STORY36_LOCAL_FLOOR_RECTS_DEV,
  type Story36GroupId,
  type Story36GroupOffset
} from './Story36KitchenLayout';

export * from './Story36KitchenLayout';

export const STORY36_COURSE_TITLE_KO = '스토리 3-6 · 광산 수상 주방';
const HALF_GRID = STORY36_GRID_STEP_DEV * 0.5;
const DOUBLE_SPAN_HALF_GRID = STORY36_GRID_STEP_DEV;
export const STORY36_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY36_STATION_IDS.northKitchen.servingHatch]: [DOUBLE_SPAN_HALF_GRID, HALF_GRID]
};
export const STORY36_DOUBLE_SPAN_MODELS_DEV = {
  [STORY36_STATION_IDS.northKitchen.servingHatch]: {
    spanX: STORY36_GRID_STEP_DEV * 2,
    spanZ: STORY36_GRID_STEP_DEV,
    rotationY: 0
  }
} as const;
export const STORY36_TIMER_POLICY_METADATA = {
  readyTimerSecondsObserved: STORY36_READY_TIMER_SECONDS_OBSERVED,
  roundDurationPolicySecondsDev: STORY36_ROUND_DURATION_POLICY_SECONDS_DEV,
  gameplayTimerSamples: STORY36_GAMEPLAY_TIMER_SAMPLES,
  status: STORY36_ROUND_DURATION_POLICY_STATUS
} as const;

export interface Story36LocalStationSpec {
  readonly stationId: string;
  readonly groupId: Story36GroupId;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly localX: number;
  readonly localY: number;
  readonly localZ: number;
  readonly workY: number;
  readonly rotationY: number;
  readonly colliderHalfX: number;
  readonly colliderHalfZ: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function localStation(
  groupId: Story36GroupId,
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
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  } = {}
): Story36LocalStationSpec {
  const workY =
    simKind === 'hob'
      ? 0.864
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  return {
    stationId,
    groupId,
    labelKo,
    simKind,
    equipmentKey,
    localX,
    localY: 0,
    localZ,
    workY,
    rotationY,
    colliderHalfX: options.colliderHalfX ?? HALF_GRID,
    colliderHalfZ: options.colliderHalfZ ?? HALF_GRID,
    ...(options.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

function counter(
  groupId: Story36GroupId,
  stationId: string,
  labelKo: string,
  x: number,
  z: number,
  yaw = 0,
  options: { readonly initialContainer?: Kitchen34StationPlacement['initialContainer'] } = {}
) {
  return localStation(groupId, stationId, labelKo, 'counter', 'counter', x, z, yaw, options);
}

const northKitchenStations: readonly Story36LocalStationSpec[] = [
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.upperBankWest1,
    '북쪽 상단 작업대 1',
    -2.8,
    -1.4
  ),
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.upperBankWest2,
    '북쪽 상단 작업대 2',
    -2.1,
    -1.4
  ),
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.upperBankWest3,
    '북쪽 상단 작업대 3',
    -1.4,
    -1.4
  ),
  localStation(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.panBurnerLeft,
    '팬 화구 1',
    'hob',
    'pan_hob',
    -0.7,
    -1.4,
    0,
    { initialContainer: { containerId: 'pan_1', kind: 'pan' } }
  ),
  localStation(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.panBurnerRight,
    '팬 화구 2',
    'hob',
    'pan_hob',
    0.7,
    -1.4,
    0,
    { initialContainer: { containerId: 'pan_2', kind: 'pan' } }
  ),
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.upperBankMiddle,
    '북쪽 상단 중앙 작업대',
    0,
    -1.4
  ),
  localStation(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.servingHatch,
    '배식구',
    'serving_station',
    'serving',
    2.45,
    -1.4
  ),
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.upperBankEast,
    '북쪽 상단 작업대 4',
    1.4,
    -1.4
  ),
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.lowerLeftBankMiddle,
    '좌측 하단 모서리 작업대',
    -2.1,
    1.4,
    Math.PI
  ),
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.lowerRightPropSupport,
    '우측 하단 붉은 물체 받침 작업대',
    2.1,
    1.4,
    Math.PI
  ),
  counter(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.plateCounter,
    '접시 작업대',
    -2.8,
    1.4,
    Math.PI,
    { initialContainer: { containerId: 'plate_1', kind: 'plate' } }
  ),
  localStation(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.choppingBoardLeft,
    '도마 1',
    'chopping_board',
    'chopping_board',
    -1.4,
    1.4,
    Math.PI
  ),
  localStation(
    STORY36_GROUP_IDS.northKitchen,
    STORY36_STATION_IDS.northKitchen.choppingBoardRight,
    '도마 2',
    'chopping_board',
    'chopping_board',
    1.4,
    1.4,
    Math.PI
  )
];

const southKitchenStations: readonly Story36LocalStationSpec[] = [
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.leftStripNorth,
    '서쪽 작업대 띠 북쪽',
    -2.8,
    -1.4,
    Math.PI / 2
  ),
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.leftStripMiddle,
    '서쪽 작업대 띠 중앙',
    -2.8,
    0,
    Math.PI / 2
  ),
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.bottomBankWest1,
    '남쪽 화구 작업대 1',
    -2.1,
    1.4,
    Math.PI
  ),
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.bottomBankWest2,
    '남쪽 화구 작업대 2',
    -1.4,
    1.4,
    Math.PI
  ),
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.bottomBankMiddle,
    '남쪽 화구 중앙 작업대',
    0,
    1.4,
    Math.PI
  ),
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.bottomBankEast1,
    '남쪽 화구 작업대 3',
    1.4,
    1.4,
    Math.PI
  ),
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.bottomBankEast2,
    '남쪽 화구 작업대 4',
    2.1,
    1.4,
    Math.PI
  ),
  counter(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.plateReturnSupport,
    '접시 반환대 인접 작업대',
    2.8,
    1.4,
    Math.PI
  ),
  localStation(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.potBurnerWest,
    '냄비 화구 1',
    'hob',
    'hob',
    -0.7,
    1.4,
    Math.PI,
    { initialContainer: { containerId: 'pot_1', kind: 'pot' } }
  ),
  localStation(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.potBurnerEast,
    '냄비 화구 2',
    'hob',
    'hob',
    0.7,
    1.4,
    Math.PI,
    { initialContainer: { containerId: 'pot_2', kind: 'pot' } }
  ),
  localStation(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.plateWest,
    '서쪽 접시 작업대 1',
    'counter',
    'counter',
    -2.8,
    -0.7,
    Math.PI / 2,
    { initialContainer: { containerId: 'plate_2', kind: 'plate' } }
  ),
  localStation(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.plateSouthwest,
    '남서쪽 접시 작업대 2',
    'counter',
    'counter',
    -2.8,
    0.7,
    Math.PI / 2,
    { initialContainer: { containerId: 'plate_3', kind: 'plate' } }
  ),
  localStation(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.trash,
    '쓰레기통',
    'trash_bin',
    'dlc_appliance',
    -2.8,
    1.4,
    Math.PI / 2
  ),
  localStation(
    STORY36_GROUP_IDS.southKitchen,
    STORY36_STATION_IDS.southKitchen.plateReturn,
    '보라색 접시 반환대',
    'return_station',
    'return',
    2.8,
    0.7,
    -Math.PI / 2
  )
];

const supplyPlatformStations: readonly Story36LocalStationSpec[] = [
  localStation(
    STORY36_GROUP_IDS.supplyPlatform,
    STORY36_STATION_IDS.supplyPlatform.tortillaCrate,
    '토르티야 상자',
    'ingredient_crate',
    'crate',
    0.35,
    -1.05,
    0,
    { defaultCrateIngredientId: 'tortilla' }
  ),
  localStation(
    STORY36_GROUP_IDS.supplyPlatform,
    STORY36_STATION_IDS.supplyPlatform.riceCrate,
    '쌀 상자',
    'ingredient_crate',
    'crate',
    1.05,
    -1.05,
    0,
    { defaultCrateIngredientId: 'rice' }
  ),
  localStation(
    STORY36_GROUP_IDS.supplyPlatform,
    STORY36_STATION_IDS.supplyPlatform.beefCrate,
    '소고기 상자',
    'ingredient_crate',
    'crate',
    -1.05,
    1.05,
    Math.PI,
    { defaultCrateIngredientId: 'beef' }
  ),
  localStation(
    STORY36_GROUP_IDS.supplyPlatform,
    STORY36_STATION_IDS.supplyPlatform.chickenCrate,
    '닭고기 상자',
    'ingredient_crate',
    'crate',
    -0.35,
    1.05,
    Math.PI,
    { defaultCrateIngredientId: 'chicken' }
  )
];

export const STORY36_NORTH_KITCHEN_LOCAL_STATIONS: readonly Story36LocalStationSpec[] =
  northKitchenStations;
export const STORY36_SOUTH_KITCHEN_LOCAL_STATIONS: readonly Story36LocalStationSpec[] =
  southKitchenStations;
export const STORY36_SUPPLY_PLATFORM_LOCAL_STATIONS: readonly Story36LocalStationSpec[] =
  supplyPlatformStations;

export const STORY36_LOCAL_STATIONS_BY_GROUP: Readonly<
  Record<Story36GroupId, readonly Story36LocalStationSpec[]>
> = {
  northKitchen: STORY36_NORTH_KITCHEN_LOCAL_STATIONS,
  southKitchen: STORY36_SOUTH_KITCHEN_LOCAL_STATIONS,
  supplyPlatform: STORY36_SUPPLY_PLATFORM_LOCAL_STATIONS
};

function worldStation(
  station: Story36LocalStationSpec,
  offset: Story36GroupOffset
): Kitchen34StationPlacement {
  const x = Number((offset.x + station.localX).toFixed(4));
  const y = Number((offset.y + station.localY).toFixed(4));
  const z = Number((offset.z + station.localZ).toFixed(4));
  const position: Vec3Tuple = [x, y, z];
  const workPoint: Vec3Tuple = [x, Number((offset.y + station.workY).toFixed(4)), z];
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
  station: Story36LocalStationSpec,
  offset: Story36GroupOffset
): StaticBoxXZ {
  const x = offset.x + station.localX;
  const z = offset.z + station.localZ;
  const span = STORY36_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
  const halfX = span?.[0] ?? station.colliderHalfX;
  const halfZ = span?.[1] ?? station.colliderHalfZ;
  return {
    id: station.stationId,
    minX: Number((x - halfX).toFixed(4)),
    maxX: Number((x + halfX).toFixed(4)),
    minZ: Number((z - halfZ).toFixed(4)),
    maxZ: Number((z + halfZ).toFixed(4))
  };
}

export function story36GroupStationsAt(
  groupId: Story36GroupId,
  offset: Story36GroupOffset
): Kitchen34StationPlacement[] {
  return STORY36_LOCAL_STATIONS_BY_GROUP[groupId].map((station) => worldStation(station, offset));
}

export function story36GroupCollidersAt(
  groupId: Story36GroupId,
  offset: Story36GroupOffset
): StaticBoxXZ[] {
  return STORY36_LOCAL_STATIONS_BY_GROUP[groupId].map((station) => worldCollider(station, offset));
}

export function story36CourseStationsAt(
  offsets: Readonly<Record<Story36GroupId, Story36GroupOffset>>
): Kitchen34StationPlacement[] {
  return (['northKitchen', 'southKitchen', 'supplyPlatform'] as const).flatMap((groupId) =>
    story36GroupStationsAt(groupId, offsets[groupId])
  );
}

export function story36CourseCollidersAt(
  offsets: Readonly<Record<Story36GroupId, Story36GroupOffset>>
): StaticBoxXZ[] {
  return (['northKitchen', 'southKitchen', 'supplyPlatform'] as const).flatMap((groupId) =>
    story36GroupCollidersAt(groupId, offsets[groupId])
  );
}

export function story36InitialWorldStations(): Kitchen34StationPlacement[] {
  return story36CourseStationsAt(STORY36_INITIAL_WORLD_OFFSETS_DEV);
}

export function story36InitialWorldColliders(): StaticBoxXZ[] {
  return story36CourseCollidersAt(STORY36_INITIAL_WORLD_OFFSETS_DEV);
}

export const STORY36_STATIONS: readonly Kitchen34StationPlacement[] = story36InitialWorldStations();
export const STORY36_COLLISION_BOXES: readonly StaticBoxXZ[] = story36InitialWorldColliders();

export interface Story36VisualPropMarker {
  readonly markerId: string;
  readonly groupId: Story36GroupId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly identityStatus: string;
}

export function story36VisualPropMarkersAt(
  offsets: Readonly<Record<Story36GroupId, Story36GroupOffset>>
): Story36VisualPropMarker[] {
  const marker = STORY36_RED_PROP_MARKER_LOCAL_DEV;
  const offset = offsets[marker.groupId];
  return [
    {
      markerId: STORY36_RED_PROP_MARKER_ID,
      groupId: marker.groupId,
      x: offset.x + marker.x,
      y: offset.y + marker.y,
      z: offset.z + marker.z,
      identityStatus: marker.identityStatus
    }
  ];
}

export const STORY36_VISUAL_PROP_MARKERS_DEV: readonly Story36VisualPropMarker[] =
  story36VisualPropMarkersAt(STORY36_INITIAL_WORLD_OFFSETS_DEV);

export interface Story36LocalSpawnPose {
  readonly groupId: Story36GroupId;
  readonly localX: number;
  readonly localZ: number;
  readonly yaw: number;
}

export interface Story36SpawnPose {
  readonly groupId: Story36GroupId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two initially visible-region starts and two additional DEV co-op interior starts. */
export const STORY36_SPAWN_POSES_LOCAL_DEV: readonly Story36LocalSpawnPose[] = [
  { groupId: 'northKitchen', localX: -0.7, localZ: 0, yaw: 0 },
  { groupId: 'southKitchen', localX: 0.7, localZ: 0, yaw: Math.PI },
  { groupId: 'northKitchen', localX: 0.7, localZ: 0, yaw: Math.PI },
  { groupId: 'southKitchen', localX: -0.7, localZ: 0, yaw: 0 }
];

export function getStory36SpawnForIndex(
  index: number,
  offsets: Readonly<Record<Story36GroupId, Story36GroupOffset>> =
    STORY36_INITIAL_WORLD_OFFSETS_DEV
): Story36SpawnPose {
  const safeIndex = Number.isFinite(index)
    ? Math.max(0, Math.floor(index)) % STORY36_SPAWN_POSES_LOCAL_DEV.length
    : 0;
  const local = STORY36_SPAWN_POSES_LOCAL_DEV[safeIndex];
  const offset = offsets[local.groupId];
  return {
    groupId: local.groupId,
    x: Number((offset.x + local.localX).toFixed(4)),
    y: offset.y,
    z: Number((offset.z + local.localZ).toFixed(4)),
    yaw: local.yaw
  };
}

export function getStory36CourseSpawnPose(
  actorId: string,
  offsets: Readonly<Record<Story36GroupId, Story36GroupOffset>> =
    STORY36_INITIAL_WORLD_OFFSETS_DEV
): Story36SpawnPose {
  const match = /(\d+)$/.exec(actorId);
  const index = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory36SpawnForIndex(index, offsets);
}

export const STORY36_SPAWN_POSES_DEV: readonly Story36SpawnPose[] = [
  getStory36SpawnForIndex(0),
  getStory36SpawnForIndex(1),
  getStory36SpawnForIndex(2),
  getStory36SpawnForIndex(3)
];

export const STORY36_COURSE_METADATA = {
  courseId: STORY36_COURSE_ID,
  titleKo: STORY36_COURSE_TITLE_KO,
  recipeIds: STORY36_RECIPE_IDS,
  initialOrderRecipeIds: STORY36_INITIAL_ORDER_RECIPE_IDS,
  recipeStatus: STORY36_RECIPE_STATUS,
  crateIngredients: STORY36_CRATE_INGREDIENTS,
  stations: STORY36_STATIONS,
  collisionBoxes: STORY36_COLLISION_BOXES,
  doubleSpanStationHalfXZDev: STORY36_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  doubleSpanModelsDev: STORY36_DOUBLE_SPAN_MODELS_DEV,
  initialContainerIds: STORY36_INITIAL_CONTAINER_IDS,
  initialPanCount: STORY36_INITIAL_PAN_COUNT,
  initialPotCount: STORY36_INITIAL_POT_COUNT,
  initialPlateCount: STORY36_INITIAL_PLATE_COUNT,
  groupIds: STORY36_GROUP_IDS,
  localStationsByGroup: STORY36_LOCAL_STATIONS_BY_GROUP,
  localFloorRectsByGroup: STORY36_LOCAL_FLOOR_RECTS_DEV,
  initialWorldFloorRectsByGroup: STORY36_INITIAL_WORLD_FLOOR_RECTS_DEV,
  initialWorldOffsetsDev: STORY36_INITIAL_WORLD_OFFSETS_DEV,
  movementBoundsDev: STORY36_MOVEMENT_BOUNDS_DEV,
  movementBoundsStatusDev: STORY36_MOVEMENT_BOUNDS_STATUS_DEV,
  viewBoundsDev: STORY36_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY36_STATION_MODEL_TARGET_XZ_DEV,
  redPropMarkers: STORY36_VISUAL_PROP_MARKERS_DEV,
  timer: STORY36_TIMER_POLICY_METADATA,
  plateReturnPolicyDev: STORY36_PLATE_RETURN_POLICY_DEV,
  source: STORY36_SOURCE_METADATA
} as const;
