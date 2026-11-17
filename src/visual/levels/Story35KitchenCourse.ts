/** Story 3-5 station data in raft-local coordinates; only initial world offsets are authored. */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY35_COURSE_ID,
  STORY35_CRATE_INGREDIENTS,
  STORY35_GRID_STEP_DEV,
  STORY35_INITIAL_CONTAINER_IDS,
  STORY35_INITIAL_FRY_BASKET_COUNT,
  STORY35_INITIAL_ORDER_RECIPE_IDS,
  STORY35_INITIAL_PLATE_COUNT,
  STORY35_MOVEMENT_BOUNDS_DEV,
  STORY35_MOVEMENT_BOUNDS_STATUS_DEV,
  STORY35_RAFT_INITIAL_OFFSETS_DEV,
  STORY35_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV,
  STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV,
  STORY35_RAFT_MOTION_STATUS,
  STORY35_RECIPE_IDS,
  STORY35_SOURCE_METADATA,
  STORY35_STATION_IDS,
  STORY35_STATION_MODEL_TARGET_XZ_DEV,
  STORY35_VIEW_BOUNDS_DEV,
  type Story35RaftId,
  type Story35RaftOffset
} from './Story35KitchenLayout';

export * from './Story35KitchenLayout';

export const STORY35_COURSE_TITLE_KO = '스토리 3-5 · 강 위의 튀김 주방';
export const STORY35_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY35_TIMER_START_RULE = 'normal_countdown_from_round_start_dev';
/** A dirty plate on the purple return pad is observed; wash timing remains unmeasured. */
export const STORY35_REQUIRES_WASH_ON_RETURN_DEV = true;
export const STORY35_WASH_REQUIREMENT_STATUS_DEV = 'dirty_plate_observed_on_purple_return_pad';
export const STORY35_WASH_DURATION_TICKS_DEV = 2;
export const STORY35_RETURN_DELAY_TICKS_DEV = 4;
export const STORY35_WASH_RETURN_TIMING_STATUS_DEV = 'unmeasured_dev_placeholders';

const HALF_GRID = STORY35_GRID_STEP_DEV * 0.5;

export interface Story35LocalStationSpec {
  readonly stationId: string;
  readonly raftId: Story35RaftId;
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
  raftId: Story35RaftId,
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
): Story35LocalStationSpec {
  const workY =
    simKind === 'deep_fryer'
      ? 0.827
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  return {
    stationId,
    raftId,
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

function blankCounter(
  raftId: Story35RaftId,
  stationId: string,
  localX: number,
  localZ: number,
  rotationY = 0
): Story35LocalStationSpec {
  return localStation(raftId, stationId, '빈 작업대', 'counter', 'counter', localX, localZ, rotationY);
}

const fryerNorthEdge: readonly Story35LocalStationSpec[] = [
  blankCounter('fryer', 's35_fryer_north_counter_1', -2.8, -1.4),
  blankCounter('fryer', 's35_fryer_north_counter_2', -2.1, -1.4),
  localStation(
    'fryer',
    STORY35_STATION_IDS.fryer.serving,
    '배식구',
    'serving_station',
    'serving',
    -0.7,
    -1.4,
    0,
    { colliderHalfX: STORY35_GRID_STEP_DEV }
  ),
  localStation(
    'fryer',
    STORY35_STATION_IDS.fryer.plateReturn,
    '보라색 접시 반환대',
    'return_station',
    'return',
    0.7,
    -1.4
  ),
  blankCounter('fryer', 's35_fryer_north_counter_3', 1.4, -1.4),
  blankCounter('fryer', 's35_fryer_north_counter_4', 2.1, -1.4),
  blankCounter('fryer', 's35_fryer_north_counter_5', 2.8, -1.4)
];

const fryerSideEdges: readonly Story35LocalStationSpec[] = [
  blankCounter('fryer', 's35_fryer_west_counter_north', -2.8, -0.7, Math.PI / 2),
  blankCounter('fryer', 's35_fryer_west_counter_middle', -2.8, 0, Math.PI / 2),
  localStation(
    'fryer',
    STORY35_STATION_IDS.fryer.fryerLeft,
    '튀김기 1',
    'deep_fryer',
    'deep_fryer',
    -2.8,
    0.7,
    Math.PI / 2,
    { initialContainer: { containerId: 'fry_basket_1', kind: 'fry_basket' } }
  ),
  blankCounter('fryer', 's35_fryer_east_counter_north', 2.8, -0.7, -Math.PI / 2),
  blankCounter('fryer', 's35_fryer_east_counter_middle', 2.8, 0, -Math.PI / 2),
  localStation(
    'fryer',
    STORY35_STATION_IDS.fryer.fryerRight,
    '튀김기 2',
    'deep_fryer',
    'deep_fryer',
    2.8,
    0.7,
    -Math.PI / 2,
    { initialContainer: { containerId: 'fry_basket_2', kind: 'fry_basket' } }
  )
];

const fryerSouthEdge: readonly Story35LocalStationSpec[] = [
  blankCounter('fryer', 's35_fryer_south_counter_1', -2.8, 1.4, Math.PI),
  blankCounter('fryer', 's35_fryer_south_counter_2', -2.1, 1.4, Math.PI),
  blankCounter('fryer', 's35_fryer_south_counter_3', -1.4, 1.4, Math.PI),
  localStation(
    'fryer',
    STORY35_STATION_IDS.fryer.potatoCrate,
    '감자 상자',
    'ingredient_crate',
    'crate',
    -0.7,
    1.4,
    Math.PI,
    { defaultCrateIngredientId: 'potato' }
  ),
  localStation(
    'fryer',
    STORY35_STATION_IDS.fryer.chickenCrate,
    '닭고기 상자',
    'ingredient_crate',
    'crate',
    0.7,
    1.4,
    Math.PI,
    { defaultCrateIngredientId: 'chicken' }
  ),
  blankCounter('fryer', 's35_fryer_south_counter_4', 1.4, 1.4, Math.PI),
  blankCounter('fryer', 's35_fryer_south_counter_5', 2.1, 1.4, Math.PI),
  blankCounter('fryer', 's35_fryer_south_counter_6', 2.8, 1.4, Math.PI)
];

const prepNorthEdge: readonly Story35LocalStationSpec[] = [
  blankCounter('prep', 's35_prep_north_counter_1', -2.8, -1.4),
  blankCounter('prep', 's35_prep_north_counter_2', -2.1, -1.4),
  localStation('prep', STORY35_STATION_IDS.prep.boardLeft, '도마 1', 'chopping_board', 'chopping_board', -1.4, -1.4),
  blankCounter('prep', 's35_prep_north_counter_3', -0.7, -1.4),
  blankCounter('prep', 's35_prep_north_counter_4', 0, -1.4),
  blankCounter('prep', 's35_prep_north_counter_5', 0.7, -1.4),
  localStation('prep', STORY35_STATION_IDS.prep.boardRight, '도마 2', 'chopping_board', 'chopping_board', 1.4, -1.4),
  blankCounter('prep', 's35_prep_north_counter_6', 2.1, -1.4),
  blankCounter('prep', 's35_prep_north_counter_7', 2.8, -1.4)
];

const prepSideEdges: readonly Story35LocalStationSpec[] = [
  blankCounter('prep', 's35_prep_west_counter_north', -2.8, -0.7, Math.PI / 2),
  localStation(
    'prep',
    STORY35_STATION_IDS.prep.plateLeft,
    '깨끗한 접시 작업대 1',
    'counter',
    'counter',
    -2.8,
    0,
    Math.PI / 2,
    { initialContainer: { containerId: 'plate_1', kind: 'plate' } }
  ),
  blankCounter('prep', 's35_prep_west_counter_south', -2.8, 0.7, Math.PI / 2),
  blankCounter('prep', 's35_prep_east_counter_north', 2.8, -0.7, -Math.PI / 2),
  localStation(
    'prep',
    STORY35_STATION_IDS.prep.plateRight,
    '깨끗한 접시 작업대 2',
    'counter',
    'counter',
    2.8,
    0,
    -Math.PI / 2,
    { initialContainer: { containerId: 'plate_2', kind: 'plate' } }
  ),
  blankCounter('prep', 's35_prep_east_counter_south', 2.8, 0.7, -Math.PI / 2)
];

const prepSouthEdge: readonly Story35LocalStationSpec[] = [
  blankCounter('prep', 's35_prep_south_counter_1', -2.8, 1.4, Math.PI),
  blankCounter('prep', 's35_prep_south_counter_2', -2.1, 1.4, Math.PI),
  blankCounter('prep', 's35_prep_south_counter_3', -1.4, 1.4, Math.PI),
  blankCounter('prep', 's35_prep_south_counter_4', -0.7, 1.4, Math.PI),
  localStation(
    'prep',
    STORY35_STATION_IDS.prep.sink,
    '싱크대·건조대',
    'sink',
    'sink',
    0.35,
    1.4,
    Math.PI,
    { colliderHalfX: STORY35_GRID_STEP_DEV }
  ),
  localStation(
    'prep',
    STORY35_STATION_IDS.prep.trash,
    '쓰레기통',
    'trash_bin',
    'trash_bin',
    1.4,
    1.4,
    Math.PI
  ),
  blankCounter('prep', 's35_prep_south_counter_5', 2.1, 1.4, Math.PI),
  blankCounter('prep', 's35_prep_south_counter_6', 2.8, 1.4, Math.PI)
];

export const STORY35_FRYER_RAFT_LOCAL_STATIONS: readonly Story35LocalStationSpec[] = [
  ...fryerNorthEdge,
  ...fryerSideEdges,
  ...fryerSouthEdge
];
export const STORY35_PREP_RAFT_LOCAL_STATIONS: readonly Story35LocalStationSpec[] = [
  ...prepNorthEdge,
  ...prepSideEdges,
  ...prepSouthEdge
];
export const STORY35_LOCAL_STATIONS_BY_RAFT: Readonly<
  Record<Story35RaftId, readonly Story35LocalStationSpec[]>
> = {
  fryer: STORY35_FRYER_RAFT_LOCAL_STATIONS,
  prep: STORY35_PREP_RAFT_LOCAL_STATIONS
};

function worldStation(
  station: Story35LocalStationSpec,
  offset: Story35RaftOffset
): Kitchen34StationPlacement {
  const x = Number((offset.x + station.localX).toFixed(4));
  const y = Number((offset.y + station.localY).toFixed(4));
  const z = Number((offset.z + station.localZ).toFixed(4));
  const position: Vec3Tuple = [x, y, z];
  const workPoint: Vec3Tuple = [
    x,
    Number((offset.y + station.workY).toFixed(4)),
    z
  ];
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
  station: Story35LocalStationSpec,
  offset: Story35RaftOffset
): StaticBoxXZ {
  const x = offset.x + station.localX;
  const z = offset.z + station.localZ;
  return {
    id: station.stationId,
    minX: Number((x - station.colliderHalfX).toFixed(4)),
    maxX: Number((x + station.colliderHalfX).toFixed(4)),
    minZ: Number((z - station.colliderHalfZ).toFixed(4)),
    maxZ: Number((z + station.colliderHalfZ).toFixed(4))
  };
}

export function story35RaftStationsAt(
  raftId: Story35RaftId,
  offset: Story35RaftOffset
): Kitchen34StationPlacement[] {
  return STORY35_LOCAL_STATIONS_BY_RAFT[raftId].map((station) => worldStation(station, offset));
}

export function story35RaftCollidersAt(
  raftId: Story35RaftId,
  offset: Story35RaftOffset
): StaticBoxXZ[] {
  return STORY35_LOCAL_STATIONS_BY_RAFT[raftId].map((station) => worldCollider(station, offset));
}

export function story35CourseStationsAt(
  offsets: Readonly<Record<Story35RaftId, Story35RaftOffset>>
): Kitchen34StationPlacement[] {
  return (['fryer', 'prep'] as const).flatMap((raftId) =>
    story35RaftStationsAt(raftId, offsets[raftId])
  );
}

export function story35CourseCollidersAt(
  offsets: Readonly<Record<Story35RaftId, Story35RaftOffset>>
): StaticBoxXZ[] {
  return (['fryer', 'prep'] as const).flatMap((raftId) =>
    story35RaftCollidersAt(raftId, offsets[raftId])
  );
}

export function story35InitialWorldStations(): Kitchen34StationPlacement[] {
  return story35CourseStationsAt(STORY35_RAFT_INITIAL_OFFSETS_DEV);
}

export function story35InitialWorldColliders(): StaticBoxXZ[] {
  return story35CourseCollidersAt(STORY35_RAFT_INITIAL_OFFSETS_DEV);
}

export const STORY35_STATIONS: readonly Kitchen34StationPlacement[] = story35InitialWorldStations();
export const STORY35_COLLISION_BOXES: readonly StaticBoxXZ[] = story35InitialWorldColliders();

export const STORY35_DOUBLE_SPAN_MODELS_DEV = {
  [STORY35_STATION_IDS.fryer.serving]: {
    spanX: STORY35_GRID_STEP_DEV * 2,
    spanZ: STORY35_GRID_STEP_DEV,
    rotationY: 0
  },
  [STORY35_STATION_IDS.prep.sink]: {
    spanX: STORY35_GRID_STEP_DEV * 2,
    spanZ: STORY35_GRID_STEP_DEV,
    rotationY: Math.PI
  }
} as const;

export interface Story35SpawnPose {
  readonly raftId: Story35RaftId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Story35LocalSpawnPose {
  readonly raftId: Story35RaftId;
  readonly localX: number;
  readonly localZ: number;
  readonly yaw: number;
}

/** Two clear interior spawn points per raft; index order assigns one to each raft first. */
export const STORY35_SPAWN_POSES_LOCAL_DEV: readonly Story35LocalSpawnPose[] = [
  { raftId: 'fryer', localX: -0.7, localZ: 0, yaw: 0 },
  { raftId: 'prep', localX: 0.7, localZ: 0, yaw: Math.PI },
  { raftId: 'fryer', localX: 0.7, localZ: 0, yaw: Math.PI },
  { raftId: 'prep', localX: -0.7, localZ: 0, yaw: 0 }
];

export function getStory35SpawnForIndex(
  index: number,
  offsets: Readonly<Record<Story35RaftId, Story35RaftOffset>> = STORY35_RAFT_INITIAL_OFFSETS_DEV
): Story35SpawnPose {
  const safeIndex = Number.isFinite(index)
    ? Math.max(0, Math.floor(index)) % STORY35_SPAWN_POSES_LOCAL_DEV.length
    : 0;
  const local = STORY35_SPAWN_POSES_LOCAL_DEV[safeIndex];
  const offset = offsets[local.raftId];
  return {
    raftId: local.raftId,
    x: Number((offset.x + local.localX).toFixed(4)),
    y: offset.y,
    z: Number((offset.z + local.localZ).toFixed(4)),
    yaw: local.yaw
  };
}

export function getStory35CourseSpawnPose(
  actorId: string,
  offsets: Readonly<Record<Story35RaftId, Story35RaftOffset>> = STORY35_RAFT_INITIAL_OFFSETS_DEV
): Story35SpawnPose {
  const suffix = Number(actorId.match(/(\d+)$/)?.[1] ?? 1);
  return getStory35SpawnForIndex(Math.max(0, suffix - 1), offsets);
}

export const STORY35_SPAWN_POSES_DEV: readonly Story35SpawnPose[] = [
  getStory35SpawnForIndex(0),
  getStory35SpawnForIndex(1),
  getStory35SpawnForIndex(2),
  getStory35SpawnForIndex(3)
];

export const STORY35_COURSE_METADATA = {
  courseId: STORY35_COURSE_ID,
  titleKo: STORY35_COURSE_TITLE_KO,
  recipeIds: STORY35_RECIPE_IDS,
  initialOrderRecipeIds: STORY35_INITIAL_ORDER_RECIPE_IDS,
  crateIngredients: STORY35_CRATE_INGREDIENTS,
  roundDurationSecondsDev: STORY35_ROUND_DURATION_SECONDS_DEV,
  timerStartRule: STORY35_TIMER_START_RULE,
  requiresWashOnReturnDev: STORY35_REQUIRES_WASH_ON_RETURN_DEV,
  washRequirementStatusDev: STORY35_WASH_REQUIREMENT_STATUS_DEV,
  washDurationTicksDev: STORY35_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY35_RETURN_DELAY_TICKS_DEV,
  washReturnTimingStatusDev: STORY35_WASH_RETURN_TIMING_STATUS_DEV,
  initialPlateCount: STORY35_INITIAL_PLATE_COUNT,
  initialFryBasketCount: STORY35_INITIAL_FRY_BASKET_COUNT,
  initialContainerIds: STORY35_INITIAL_CONTAINER_IDS,
  stations: STORY35_STATIONS,
  collisionBoxes: STORY35_COLLISION_BOXES,
  spawnPosesDev: STORY35_SPAWN_POSES_DEV,
  localStationsByRaft: STORY35_LOCAL_STATIONS_BY_RAFT,
  localFloorRectsByRaft: STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV,
  initialWorldFloorRectsByRaft: STORY35_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV,
  initialOffsetsDev: STORY35_RAFT_INITIAL_OFFSETS_DEV,
  initialWaterGapDev: STORY35_INITIAL_WATER_GAP_DEV,
  motionStatus: STORY35_RAFT_MOTION_STATUS,
  movementBoundsDev: STORY35_MOVEMENT_BOUNDS_DEV,
  movementBoundsStatusDev: STORY35_MOVEMENT_BOUNDS_STATUS_DEV,
  viewBoundsDev: STORY35_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY35_STATION_MODEL_TARGET_XZ_DEV,
  source: STORY35_SOURCE_METADATA
} as const;
