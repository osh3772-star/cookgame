/** Story 4-2 station data in raft-local coordinates; geometry, motion, and timings are DEV. */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY42_CANDIDATE_FRIED_RECIPE_IDS,
  STORY42_COUNTER_BELTS_DEV,
  STORY42_COURSE_ID,
  STORY42_CRATE_INGREDIENTS,
  STORY42_CRATE_INGREDIENT_STATUS,
  STORY42_EXTINGUISHER_STATUS,
  STORY42_GAMEPLAY_TIMER_SAMPLES,
  STORY42_GRID_STEP_DEV,
  STORY42_INITIAL_CONTAINER_IDS,
  STORY42_INITIAL_FRY_BASKET_COUNT,
  STORY42_INITIAL_ORDER_RECIPE_IDS,
  STORY42_INITIAL_PLATE_COUNT,
  STORY42_INITIAL_WATER_GAP_DEV,
  STORY42_MOVEMENT_BOUNDS_DEV,
  STORY42_OBSERVED_ORDER_RECIPE_IDS,
  STORY42_PLATE_STACKS_DEV,
  STORY42_RAFT_DOCKED_OFFSETS_DEV,
  STORY42_RAFT_IDS,
  STORY42_RAFT_INITIAL_OFFSETS_DEV,
  STORY42_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV,
  STORY42_RAFT_LOCAL_FLOOR_RECTS_DEV,
  STORY42_RAFT_MOTION_STATUS,
  STORY42_RECIPE_IDS,
  STORY42_RECIPE_STATUS,
  STORY42_ROUND_DURATION_POLICY_STATUS,
  STORY42_ROUND_DURATION_SECONDS_DEV,
  STORY42_SOURCE_METADATA,
  STORY42_STAR_THRESHOLDS_2P_OBSERVED,
  STORY42_STATION_HALF_GRID_DEV,
  STORY42_STATION_IDS,
  STORY42_STATION_MODEL_TARGET_XZ_DEV,
  STORY42_THROW_BOUNDS_DEV,
  STORY42_VIEW_BOUNDS_DEV,
  type Story42CounterBeltPathDev,
  type Story42CounterBeltTileDev,
  type Story42RaftId,
  type Story42RaftOffset
} from './Story42KitchenLayout';

export * from './Story42KitchenLayout';

export const STORY42_COURSE_TITLE_KO = '스토리 4-2 · 두 뗏목 튀김·샐러드 주방';

export const STORY42_TIMER_POLICY = {
  durationSecondsDev: STORY42_ROUND_DURATION_SECONDS_DEV,
  startRule: 'normal_round_countdown_dev',
  gameplaySamples: STORY42_GAMEPLAY_TIMER_SAMPLES,
  status: STORY42_ROUND_DURATION_POLICY_STATUS
} as const;

export const STORY42_WASHING_POLICY = {
  requiredObserved: true,
  dirtyPlateReturnRaft: STORY42_RAFT_IDS.southRaft,
  washSinkRaft: STORY42_RAFT_IDS.northRaft,
  washDurationTicksDev: 2,
  returnDelayTicksDev: 4,
  status: 'dirty return pad observed on southRaft and double-span sink observed on northRaft; wash and return timings unmeasured DEV'
} as const;

const HALF_GRID = STORY42_STATION_HALF_GRID_DEV;
const DOUBLE_SPAN_HALF_GRID = STORY42_GRID_STEP_DEV;

export const STORY42_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY42_STATION_IDS.northRaft.sink]: [DOUBLE_SPAN_HALF_GRID, HALF_GRID],
  [STORY42_STATION_IDS.southRaft.servingHatch]: [DOUBLE_SPAN_HALF_GRID, HALF_GRID]
};

export const STORY42_DOUBLE_SPAN_MODELS_DEV = {
  [STORY42_STATION_IDS.northRaft.sink]: {
    spanX: STORY42_GRID_STEP_DEV * 2,
    spanZ: STORY42_GRID_STEP_DEV,
    rotationY: 0
  },
  [STORY42_STATION_IDS.southRaft.servingHatch]: {
    spanX: STORY42_GRID_STEP_DEV * 2,
    spanZ: STORY42_GRID_STEP_DEV,
    rotationY: Math.PI
  }
} as const;

export interface Story42LocalStationSpec {
  readonly stationId: string;
  readonly raftId: Story42RaftId;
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
  raftId: Story42RaftId,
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
): Story42LocalStationSpec {
  const doubleSpan = STORY42_DOUBLE_SPAN_STATION_HALF_XZ_DEV[stationId];
  return {
    stationId,
    raftId,
    labelKo,
    simKind,
    equipmentKey,
    localX,
    localY: 0,
    localZ,
    workY: defaultWorkYFor(simKind),
    rotationY,
    colliderHalfX: options.colliderHalfX ?? doubleSpan?.[0] ?? HALF_GRID,
    colliderHalfZ: options.colliderHalfZ ?? doubleSpan?.[1] ?? HALF_GRID,
    ...(options.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

function counter(
  raftId: Story42RaftId,
  stationId: string,
  labelKo: string,
  localX: number,
  localZ: number,
  rotationY = 0,
  options: { readonly initialContainer?: Kitchen34StationPlacement['initialContainer'] } = {}
): Story42LocalStationSpec {
  return localStation(raftId, stationId, labelKo, 'counter', 'counter', localX, localZ, rotationY, options);
}

function beltStation(tile: Story42CounterBeltTileDev): Story42LocalStationSpec {
  const isNorthRaft = tile.raftId === 'northRaft';
  const isHorizontalLeg = tile.directionX !== 0;
  const rotationY = isNorthRaft
    ? isHorizontalLeg
      ? Math.PI
      : -Math.PI / 2
    : isHorizontalLeg
      ? 0
      : Math.PI / 2;
  return counter(
    tile.raftId,
    tile.stationId,
    `컨베이어 작업대 ${tile.sequenceIndex + 1}`,
    tile.localX,
    tile.localZ,
    rotationY
  );
}

const northRaftStations: readonly Story42LocalStationSpec[] = [
  counter('northRaft', STORY42_STATION_IDS.northRaft.northCornerCounter, '북서 모서리 작업대', -2.8, -1.4, 0),
  localStation('northRaft', STORY42_STATION_IDS.northRaft.sink, '싱크대·건조대', 'sink', 'sink', -1.75, -1.4, 0),
  counter('northRaft', STORY42_STATION_IDS.northRaft.plateOneCounter, '깨끗한 접시 작업대 1', -0.7, -1.4, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  localStation('northRaft', STORY42_STATION_IDS.northRaft.fryerOne, '튀김기 1', 'deep_fryer', 'deep_fryer', 0, -1.4, 0, {
    initialContainer: { containerId: 'fry_basket_1', kind: 'fry_basket' }
  }),
  counter('northRaft', STORY42_STATION_IDS.northRaft.plateTwoCounter, '깨끗한 접시 작업대 2', 0.7, -1.4, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  localStation('northRaft', STORY42_STATION_IDS.northRaft.fryerTwo, '튀김기 2', 'deep_fryer', 'deep_fryer', 1.4, -1.4, 0, {
    initialContainer: { containerId: 'fry_basket_2', kind: 'fry_basket' }
  }),
  counter('northRaft', STORY42_STATION_IDS.northRaft.northEastCounter, '북동 작업대', 2.1, -1.4, 0),
  counter('northRaft', STORY42_STATION_IDS.northRaft.westUpperCounter, '서쪽 상단 작업대', -2.8, -0.7, Math.PI / 2),
  localStation('northRaft', STORY42_STATION_IDS.northRaft.lettuceCrate, '양상추 상자', 'ingredient_crate', 'crate', -2.8, 0, Math.PI / 2, {
    defaultCrateIngredientId: 'lettuce'
  }),
  counter('northRaft', STORY42_STATION_IDS.northRaft.westLowerCounter, '서쪽 하단 작업대', -2.8, 0.7, Math.PI / 2),
  localStation('northRaft', STORY42_STATION_IDS.northRaft.tomatoCrate, '토마토 상자', 'ingredient_crate', 'crate', -2.8, 1.4, Math.PI / 2, {
    defaultCrateIngredientId: 'tomato'
  }),
  localStation('northRaft', STORY42_STATION_IDS.northRaft.trash, '쓰레기통', 'trash_bin', 'counter', -0.7, 1.4, Math.PI),
  ...STORY42_COUNTER_BELTS_DEV.northRaft.tiles.map(beltStation)
];

const southRaftStations: readonly Story42LocalStationSpec[] = [
  ...STORY42_COUNTER_BELTS_DEV.southRaft.tiles.map(beltStation),
  localStation('southRaft', STORY42_STATION_IDS.southRaft.trash, '쓰레기통', 'trash_bin', 'counter', 0.7, -1.4, 0),
  localStation('southRaft', STORY42_STATION_IDS.southRaft.plateReturn, '더러운 접시 반환대', 'return_station', 'return', 2.8, -1.4, -Math.PI / 2),
  localStation('southRaft', STORY42_STATION_IDS.southRaft.chickenCrate, '닭고기 상자', 'ingredient_crate', 'crate', 2.8, -0.7, -Math.PI / 2, {
    defaultCrateIngredientId: 'chicken'
  }),
  localStation('southRaft', STORY42_STATION_IDS.southRaft.potatoCrate, '감자 상자', 'ingredient_crate', 'crate', 2.8, 0, -Math.PI / 2, {
    defaultCrateIngredientId: 'potato'
  }),
  counter('southRaft', STORY42_STATION_IDS.southRaft.eastLowerCounter, '동쪽 하단 접시 작업대', 2.8, 0.7, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),
  counter('southRaft', STORY42_STATION_IDS.southRaft.southEastCornerCounter, '남동 모서리 작업대', 2.8, 1.4, Math.PI),
  counter('southRaft', STORY42_STATION_IDS.southRaft.southWestCounter, '남서 작업대', -2.1, 1.4, Math.PI),
  localStation('southRaft', STORY42_STATION_IDS.southRaft.boardLeft, '도마 1', 'chopping_board', 'chopping_board', -1.4, 1.4, Math.PI),
  counter('southRaft', STORY42_STATION_IDS.southRaft.southMiddleCounter, '남쪽 중앙 접시 작업대', -0.7, 1.4, Math.PI, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  localStation('southRaft', STORY42_STATION_IDS.southRaft.boardRight, '도마 2', 'chopping_board', 'chopping_board', 0, 1.4, Math.PI),
  counter('southRaft', STORY42_STATION_IDS.southRaft.southPreServingCounter, '배식구 옆 작업대', 0.7, 1.4, Math.PI),
  localStation('southRaft', STORY42_STATION_IDS.southRaft.servingHatch, '배식구', 'serving_station', 'serving', 1.75, 1.4, Math.PI)
];

export const STORY42_NORTH_RAFT_LOCAL_STATIONS: readonly Story42LocalStationSpec[] = northRaftStations;
export const STORY42_SOUTH_RAFT_LOCAL_STATIONS: readonly Story42LocalStationSpec[] = southRaftStations;
export const STORY42_LOCAL_STATIONS_BY_RAFT: Readonly<
  Record<Story42RaftId, readonly Story42LocalStationSpec[]>
> = {
  northRaft: STORY42_NORTH_RAFT_LOCAL_STATIONS,
  southRaft: STORY42_SOUTH_RAFT_LOCAL_STATIONS
};

function worldStation(
  station: Story42LocalStationSpec,
  offset: Story42RaftOffset
): Kitchen34StationPlacement {
  const round = (n: number) => Number(n.toFixed(4));
  const x = round(offset.x + station.localX);
  const y = round(offset.y + station.localY);
  const z = round(offset.z + station.localZ);
  const position: Vec3Tuple = [x, y, z];
  const workPoint: Vec3Tuple = [x, round(offset.y + station.workY), z];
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
  station: Story42LocalStationSpec,
  offset: Story42RaftOffset
): StaticBoxXZ {
  const round = (n: number) => Number(n.toFixed(4));
  const x = offset.x + station.localX;
  const z = offset.z + station.localZ;
  return {
    id: station.stationId,
    minX: round(x - station.colliderHalfX),
    maxX: round(x + station.colliderHalfX),
    minZ: round(z - station.colliderHalfZ),
    maxZ: round(z + station.colliderHalfZ)
  };
}

export function story42RaftStationsAt(
  raftId: Story42RaftId,
  offset: Story42RaftOffset
): Kitchen34StationPlacement[] {
  return STORY42_LOCAL_STATIONS_BY_RAFT[raftId].map((station) => worldStation(station, offset));
}

export function story42RaftCollidersAt(
  raftId: Story42RaftId,
  offset: Story42RaftOffset
): StaticBoxXZ[] {
  return STORY42_LOCAL_STATIONS_BY_RAFT[raftId].map((station) => worldCollider(station, offset));
}

export function story42CourseStationsAt(
  offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>>
): Kitchen34StationPlacement[] {
  return (['northRaft', 'southRaft'] as const).flatMap((raftId) =>
    story42RaftStationsAt(raftId, offsets[raftId])
  );
}

export function story42CourseCollidersAt(
  offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>>
): StaticBoxXZ[] {
  return (['northRaft', 'southRaft'] as const).flatMap((raftId) =>
    story42RaftCollidersAt(raftId, offsets[raftId])
  );
}

export function story42InitialWorldStations(): Kitchen34StationPlacement[] {
  return story42CourseStationsAt(STORY42_RAFT_INITIAL_OFFSETS_DEV);
}

export function story42InitialWorldColliders(): StaticBoxXZ[] {
  return story42CourseCollidersAt(STORY42_RAFT_INITIAL_OFFSETS_DEV);
}

export const STORY42_STATIONS: readonly Kitchen34StationPlacement[] = story42InitialWorldStations();
export const STORY42_COLLISION_BOXES: readonly StaticBoxXZ[] = story42InitialWorldColliders();

export interface Story42WorldCounterBeltTileDev extends Story42CounterBeltTileDev {
  readonly worldX: number;
  readonly worldY: number;
  readonly worldZ: number;
}

export interface Story42WorldCounterBeltPathDev extends Omit<Story42CounterBeltPathDev, 'tiles'> {
  readonly tiles: readonly Story42WorldCounterBeltTileDev[];
}

export function story42CourseBeltsAt(
  offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>> = STORY42_RAFT_INITIAL_OFFSETS_DEV
): Readonly<Record<Story42RaftId, Story42WorldCounterBeltPathDev>> {
  const round = (n: number) => Number(n.toFixed(4));
  const mapBelt = (raftId: Story42RaftId): Story42WorldCounterBeltPathDev => {
    const belt = STORY42_COUNTER_BELTS_DEV[raftId];
    const offset = offsets[raftId];
    return {
      ...belt,
      tiles: belt.tiles.map((tile) => ({
        ...tile,
        worldX: round(offset.x + tile.localX),
        worldY: round(offset.y + belt.surfaceHeightDev),
        worldZ: round(offset.z + tile.localZ)
      }))
    };
  };
  return {
    northRaft: mapBelt('northRaft'),
    southRaft: mapBelt('southRaft')
  };
}

export const STORY42_WORLD_COUNTER_BELTS_DEV = story42CourseBeltsAt(STORY42_RAFT_INITIAL_OFFSETS_DEV);

export interface Story42LocalSpawnPose {
  readonly raftId: Story42RaftId;
  readonly localX: number;
  readonly localZ: number;
  readonly yaw: number;
}

export interface Story42SpawnPose {
  readonly raftId: Story42RaftId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Two clear interior start poses per raft; alternating assignment starts 1P/2P on opposite rafts. */
export const STORY42_SPAWN_POSES_LOCAL_DEV: readonly Story42LocalSpawnPose[] = [
  { raftId: 'northRaft', localX: 0.7, localZ: 0, yaw: 0 },
  { raftId: 'southRaft', localX: -0.7, localZ: 0, yaw: Math.PI },
  { raftId: 'northRaft', localX: -0.7, localZ: 0, yaw: Math.PI },
  { raftId: 'southRaft', localX: 0.7, localZ: 0, yaw: 0 }
];

export function getStory42SpawnForIndex(
  index: number,
  offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>> = STORY42_RAFT_INITIAL_OFFSETS_DEV
): Story42SpawnPose {
  const safeIndex = Number.isFinite(index)
    ? Math.max(0, Math.floor(index)) % STORY42_SPAWN_POSES_LOCAL_DEV.length
    : 0;
  const local = STORY42_SPAWN_POSES_LOCAL_DEV[safeIndex];
  const offset = offsets[local.raftId];
  return {
    raftId: local.raftId,
    x: Number((offset.x + local.localX).toFixed(4)),
    y: offset.y,
    z: Number((offset.z + local.localZ).toFixed(4)),
    yaw: local.yaw
  };
}

export function getStory42CourseSpawnPose(
  actorId: string,
  offsets: Readonly<Record<Story42RaftId, Story42RaftOffset>> = STORY42_RAFT_INITIAL_OFFSETS_DEV
): Story42SpawnPose {
  const match = /(\d+)$/.exec(actorId);
  const index = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory42SpawnForIndex(index, offsets);
}

export const STORY42_SPAWN_POSES_DEV: readonly Story42SpawnPose[] = [
  getStory42SpawnForIndex(0),
  getStory42SpawnForIndex(1),
  getStory42SpawnForIndex(2),
  getStory42SpawnForIndex(3)
];

export const STORY42_COURSE_METADATA = {
  courseId: STORY42_COURSE_ID,
  titleKo: STORY42_COURSE_TITLE_KO,
  observedOrderRecipeIds: STORY42_OBSERVED_ORDER_RECIPE_IDS,
  candidateFriedRecipeIds: STORY42_CANDIDATE_FRIED_RECIPE_IDS,
  recipeIds: STORY42_RECIPE_IDS,
  initialOrderRecipeIds: STORY42_INITIAL_ORDER_RECIPE_IDS,
  recipeStatus: STORY42_RECIPE_STATUS,
  crateIngredients: STORY42_CRATE_INGREDIENTS,
  crateIngredientStatus: STORY42_CRATE_INGREDIENT_STATUS,
  raftIds: STORY42_RAFT_IDS,
  stations: STORY42_STATIONS,
  collisionBoxes: STORY42_COLLISION_BOXES,
  localStationsByRaft: STORY42_LOCAL_STATIONS_BY_RAFT,
  doubleSpanStationHalfXZDev: STORY42_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  doubleSpanModelsDev: STORY42_DOUBLE_SPAN_MODELS_DEV,
  counterBeltsDev: STORY42_COUNTER_BELTS_DEV,
  worldCounterBeltsDev: STORY42_WORLD_COUNTER_BELTS_DEV,
  initialContainerIds: STORY42_INITIAL_CONTAINER_IDS,
  initialFryBasketCount: STORY42_INITIAL_FRY_BASKET_COUNT,
  initialPlateCount: STORY42_INITIAL_PLATE_COUNT,
  plateStacksDev: STORY42_PLATE_STACKS_DEV,
  localFloorRectsByRaft: STORY42_RAFT_LOCAL_FLOOR_RECTS_DEV,
  initialWorldFloorRectsByRaft: STORY42_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV,
  initialOffsetsDev: STORY42_RAFT_INITIAL_OFFSETS_DEV,
  dockedOffsetsDev: STORY42_RAFT_DOCKED_OFFSETS_DEV,
  initialWaterGapDev: STORY42_INITIAL_WATER_GAP_DEV,
  raftMotionStatus: STORY42_RAFT_MOTION_STATUS,
  movementBoundsDev: STORY42_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY42_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY42_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY42_STATION_MODEL_TARGET_XZ_DEV,
  spawnPosesDev: STORY42_SPAWN_POSES_DEV,
  timer: STORY42_TIMER_POLICY,
  washing: STORY42_WASHING_POLICY,
  starThresholds2pObserved: STORY42_STAR_THRESHOLDS_2P_OBSERVED,
  extinguisherStatus: STORY42_EXTINGUISHER_STATUS,
  source: STORY42_SOURCE_METADATA
} as const;
