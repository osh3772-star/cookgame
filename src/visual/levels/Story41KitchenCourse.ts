/** Story 4-1 static street-kitchen course data. Authored geometry/timings are DEV, not measurements. */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { KitchenTrafficLane } from './KitchenTrafficMotion';
import {
  STORY41_AREA_OFFSETS_DEV,
  STORY41_BELT_CYCLE_DEV,
  STORY41_BELT_LOCAL_REGIONS_DEV,
  STORY41_COURSE_ID,
  STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY41_EXTINGUISHER_STAND_ID,
  STORY41_FIXED_CRATE_INGREDIENTS,
  STORY41_FLOOR_RECTS_DEV,
  STORY41_INITIAL_CONTAINER_IDS,
  STORY41_INITIAL_PLATE_COUNT,
  STORY41_INITIAL_POT_COUNT,
  STORY41_MOVEMENT_BOUNDS_DEV,
  STORY41_PLATE_STACKS_DEV,
  STORY41_RECIPE_IDS,
  STORY41_RECIPE_STATUS,
  STORY41_ROAD_MARKINGS_DEV,
  STORY41_SOURCE_METADATA,
  STORY41_STATION_IDS,
  STORY41_STATION_HALF_GRID_DEV,
  STORY41_THROW_BOUNDS_DEV,
  STORY41_VIEW_BOUNDS_DEV,
  type Story41BeltRegionDev,
  type Story41KitchenSide
} from './Story41KitchenLayout';

export * from './Story41KitchenLayout';

export const STORY41_COURSE_TITLE_KO = '스토리 4-1 · 교통 체증 스시';
export const STORY41_ROUND_DURATION_SECONDS_OBSERVED = 180;
export const STORY41_TIMER_POLICY = {
  durationSeconds: STORY41_ROUND_DURATION_SECONDS_OBSERVED,
  startRule: 'normal_round_countdown',
  status: 'fresh run shows 3:00; ordinary prep continues during countdown'
} as const;
export const STORY41_WASHING_POLICY = {
  requiredObserved: true,
  dirtyPlateReturnSide: 'rightKitchen',
  washSinkSide: 'leftKitchen',
  washDurationSecondsDev: null,
  returnDelaySecondsDev: null,
  status: 'dirty plates return on the right and are carried to the left sink; exact timings unmeasured'
} as const;

const HALF_GRID_DEV = STORY41_STATION_HALF_GRID_DEV;

export interface Story41LocalStationSpec {
  readonly stationId: string;
  readonly kitchenSide: Story41KitchenSide;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly localX: number;
  readonly localZ: number;
  readonly rotationY: number;
  readonly colliderHalfX: number;
  readonly colliderHalfZ: number;
  readonly workY: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function localStation(
  kitchenSide: Story41KitchenSide,
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  localX: number,
  localZ: number,
  options: {
    readonly rotationY?: number;
    readonly colliderHalfX?: number;
    readonly colliderHalfZ?: number;
    readonly workY?: number;
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  } = {}
): Story41LocalStationSpec {
  const defaultWorkY =
    simKind === 'hob'
      ? 0.864
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  return {
    stationId,
    kitchenSide,
    labelKo,
    simKind,
    equipmentKey,
    localX,
    localZ,
    rotationY: options.rotationY ?? 0,
    colliderHalfX: options.colliderHalfX ?? HALF_GRID_DEV,
    colliderHalfZ: options.colliderHalfZ ?? HALF_GRID_DEV,
    workY: options.workY ?? defaultWorkY,
    ...(options.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

function counter(
  kitchenSide: Story41KitchenSide,
  stationId: string,
  labelKo: string,
  localX: number,
  localZ: number
): Story41LocalStationSpec {
  return localStation(kitchenSide, stationId, labelKo, 'counter', 'counter', localX, localZ);
}

const leftKitchenStations: readonly Story41LocalStationSpec[] = [
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.topCounterWest, '상단 서쪽 작업대', -2.8, -2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.topCounterCenter, '상단 중앙 작업대', -2.1, -2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.topCounterHobWest, '화구 옆 작업대', -1.4, -2.8),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.hobNorth,
    '냄비 화구 1',
    'hob',
    'hob',
    -0.7,
    -2.8,
    { initialContainer: { containerId: 'pot_1', kind: 'pot' } }
  ),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.hobSouth,
    '냄비 화구 2',
    'hob',
    'hob',
    0,
    -2.8,
    { initialContainer: { containerId: 'pot_2', kind: 'pot' } }
  ),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.topCounterHobEast, '화구 동쪽 작업대', 0.7, -2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.topCounterEast, '상단 동쪽 작업대 1', 1.4, -2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.topCounterEast2, '상단 동쪽 작업대 2', 2.1, -2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.topCounterEast3, '상단 동쪽 작업대 3', 2.8, -2.8),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.boardNorth,
    '도마 1',
    'chopping_board',
    'chopping_board',
    3.5,
    -0.7
  ),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.boardSouth,
    '도마 2',
    'chopping_board',
    'chopping_board',
    3.5,
    0
  ),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.sink,
    '싱크대',
    'sink',
    'sink',
    3.5,
    0.7
  ),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.cucumberCrate,
    '오이 상자',
    'ingredient_crate',
    'crate',
    -2.8,
    2.8,
    { defaultCrateIngredientId: 'cucumber' }
  ),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.plateOne,
    '깨끗한 접시 작업대 1',
    'counter',
    'counter',
    -1.4,
    2.8,
    { initialContainer: { containerId: 'plate_1', kind: 'plate' } }
  ),
  localStation(
    'leftKitchen',
    STORY41_STATION_IDS.leftKitchen.plateTwo,
    '깨끗한 접시 작업대 2',
    'counter',
    'counter',
    -0.7,
    2.8,
    { initialContainer: { containerId: 'plate_2', kind: 'plate' } }
  ),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.bottomCounterInner, '하단 안쪽 작업대', 0, 2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.bottomCounterCenter, '하단 중앙 작업대', 0.7, 2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.bottomCounterEast, '하단 동쪽 작업대 1', 1.4, 2.8),
  counter('leftKitchen', STORY41_STATION_IDS.leftKitchen.bottomCounterEast2, '하단 동쪽 작업대 2', 2.1, 2.8)
];

const rightKitchenStations: readonly Story41LocalStationSpec[] = [
  counter('rightKitchen', STORY41_STATION_IDS.rightKitchen.upperCounterCenter, '상단 안쪽 작업대', 0, -2.8),
  counter('rightKitchen', STORY41_STATION_IDS.rightKitchen.upperCounterEast, '상단 동쪽 작업대', 1.4, -2.8),
  localStation(
    'rightKitchen',
    STORY41_STATION_IDS.rightKitchen.cleanPlate,
    '깨끗한 접시 작업대',
    'counter',
    'counter',
    -2.8,
    -2.8,
    { initialContainer: { containerId: 'plate_3', kind: 'plate' } }
  ),
  localStation(
    'rightKitchen',
    STORY41_STATION_IDS.rightKitchen.servingHatch,
    '배식구',
    'serving_station',
    'serving',
    2.8,
    -2.8,
    {
      colliderHalfX: STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV[
        STORY41_STATION_IDS.rightKitchen.servingHatch
      ][0],
      colliderHalfZ: STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV[
        STORY41_STATION_IDS.rightKitchen.servingHatch
      ][1]
    }
  ),
  localStation(
    'rightKitchen',
    STORY41_STATION_IDS.rightKitchen.dirtyPlateReturn,
    '더러운 접시 반환대',
    'return_station',
    'return',
    2.8,
    -1.4
  ),
  counter('rightKitchen', STORY41_STATION_IDS.rightKitchen.lowerCounterEast, '하단 동쪽 작업대', 1.4, 2.8),
  counter('rightKitchen', STORY41_STATION_IDS.rightKitchen.lowerCounterEast2, '하단 모서리 작업대', 2.8, 2.8)
];

export const STORY41_LEFT_KITCHEN_LOCAL_STATIONS_DEV: readonly Story41LocalStationSpec[] =
  leftKitchenStations;
export const STORY41_RIGHT_KITCHEN_LOCAL_STATIONS_DEV: readonly Story41LocalStationSpec[] =
  rightKitchenStations;
export const STORY41_LOCAL_STATIONS_BY_KITCHEN_DEV: Readonly<
  Record<Story41KitchenSide, readonly Story41LocalStationSpec[]>
> = {
  leftKitchen: STORY41_LEFT_KITCHEN_LOCAL_STATIONS_DEV,
  rightKitchen: STORY41_RIGHT_KITCHEN_LOCAL_STATIONS_DEV
};

function worldStation(station: Story41LocalStationSpec): Kitchen34StationPlacement {
  const offset = STORY41_AREA_OFFSETS_DEV[station.kitchenSide];
  const x = Number((offset.x + station.localX).toFixed(4));
  const z = Number((offset.z + station.localZ).toFixed(4));
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, station.workY, z];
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

function worldStationCollider(station: Story41LocalStationSpec): StaticBoxXZ {
  const offset = STORY41_AREA_OFFSETS_DEV[station.kitchenSide];
  const x = offset.x + station.localX;
  const z = offset.z + station.localZ;
  const doubleSpan = STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
  const halfX = doubleSpan?.[0] ?? station.colliderHalfX;
  const halfZ = doubleSpan?.[1] ?? station.colliderHalfZ;
  return {
    id: station.stationId,
    minX: Number((x - halfX).toFixed(4)),
    maxX: Number((x + halfX).toFixed(4)),
    minZ: Number((z - halfZ).toFixed(4)),
    maxZ: Number((z + halfZ).toFixed(4))
  };
}

export const STORY41_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...leftKitchenStations.map(worldStation),
  ...rightKitchenStations.map(worldStation)
];
export const STORY41_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...leftKitchenStations.map(worldStationCollider),
  ...rightKitchenStations.map(worldStationCollider)
];
export const STORY41_DOUBLE_SPAN_MODELS_DEV = {
  [STORY41_STATION_IDS.rightKitchen.servingHatch]: {
    spanX:
      STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV[
        STORY41_STATION_IDS.rightKitchen.servingHatch
      ][0] * 2,
    spanZ:
      STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV[
        STORY41_STATION_IDS.rightKitchen.servingHatch
      ][1] * 2,
    rotationY: 0
  }
} as const;

export interface Story41BeltRegionWorldDev extends Story41BeltRegionDev {
  readonly worldX: number;
  readonly worldZ: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly collisionBox: StaticBoxXZ;
  readonly spawnIntervalSecondsDev: number;
  readonly travelSecondsDev: number;
  readonly maxVisibleItemsDev: number;
  readonly movesChefPlatform: false;
}

function worldBeltRegion(beltKey: 'leftSupply' | 'rightSupply'): Story41BeltRegionWorldDev {
  const belt = STORY41_BELT_LOCAL_REGIONS_DEV[beltKey];
  const offset = STORY41_AREA_OFFSETS_DEV[belt.areaId];
  const worldX = offset.x + belt.x;
  const worldZ = offset.z + belt.z;
  const minX = worldX - belt.width / 2;
  const maxX = worldX + belt.width / 2;
  const minZ = worldZ - belt.depth / 2;
  const maxZ = worldZ + belt.depth / 2;
  return {
    ...belt,
    worldX,
    worldZ,
    minX,
    maxX,
    minZ,
    maxZ,
    collisionBox: {
      id: belt.beltId,
      minX,
      maxX,
      minZ,
      maxZ
    },
    spawnIntervalSecondsDev: STORY41_BELT_CYCLE_DEV.spawnIntervalSeconds,
    travelSecondsDev: STORY41_BELT_CYCLE_DEV.travelSeconds,
    maxVisibleItemsDev: STORY41_BELT_CYCLE_DEV.maxVisibleItems,
    movesChefPlatform: false
  };
}

export const STORY41_BELT_REGIONS_DEV = {
  leftSupply: worldBeltRegion('leftSupply'),
  rightSupply: worldBeltRegion('rightSupply')
} as const;
export const STORY41_BELT_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  STORY41_BELT_REGIONS_DEV.leftSupply.collisionBox,
  STORY41_BELT_REGIONS_DEV.rightSupply.collisionBox
];

export interface Story41ExtinguisherStandDev {
  readonly id: string;
  readonly position: Vec3Tuple;
  readonly halfExtentsXZ: readonly [number, number];
  readonly status: 'source-visible extinguisher; stand extents/orientation are authored DEV';
}

const extinguisherOffset = STORY41_AREA_OFFSETS_DEV.rightKitchen;
export const STORY41_EXTINGUISHER_STAND_DEV: Story41ExtinguisherStandDev = {
  id: STORY41_EXTINGUISHER_STAND_ID,
  position: [extinguisherOffset.x - 1.4, 0, -2.8],
  halfExtentsXZ: [0.2, 0.2],
  status: 'source-visible extinguisher; stand extents/orientation are authored DEV'
};
export const STORY41_EXTINGUISHER_COLLISION_BOX_DEV: StaticBoxXZ = {
  id: STORY41_EXTINGUISHER_STAND_ID,
  minX: STORY41_EXTINGUISHER_STAND_DEV.position[0] - STORY41_EXTINGUISHER_STAND_DEV.halfExtentsXZ[0],
  maxX: STORY41_EXTINGUISHER_STAND_DEV.position[0] + STORY41_EXTINGUISHER_STAND_DEV.halfExtentsXZ[0],
  minZ: STORY41_EXTINGUISHER_STAND_DEV.position[2] - STORY41_EXTINGUISHER_STAND_DEV.halfExtentsXZ[1],
  maxZ: STORY41_EXTINGUISHER_STAND_DEV.position[2] + STORY41_EXTINGUISHER_STAND_DEV.halfExtentsXZ[1]
};

export interface Story41TrafficLightPositionDev {
  readonly id: string;
  readonly position: Vec3Tuple;
  readonly heightDev: number;
}

export const STORY41_TRAFFIC_LIGHT_POSITIONS_DEV: readonly Story41TrafficLightPositionDev[] = [
  { id: 's41_traffic_light_west', position: [-2.4, 0, -1.4], heightDev: 1.7 },
  { id: 's41_traffic_light_east', position: [2.4, 0, -1.4], heightDev: 1.7 }
];

export const STORY41_TRAFFIC_LIGHT_COLLISION_HALF_EXTENTS_DEV = 0.1;

export const STORY41_TRAFFIC_LIGHT_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY41_TRAFFIC_LIGHT_POSITIONS_DEV.map((light) => ({
    id: light.id,
    minX: light.position[0] - STORY41_TRAFFIC_LIGHT_COLLISION_HALF_EXTENTS_DEV,
    maxX: light.position[0] + STORY41_TRAFFIC_LIGHT_COLLISION_HALF_EXTENTS_DEV,
    minZ: light.position[2] - STORY41_TRAFFIC_LIGHT_COLLISION_HALF_EXTENTS_DEV,
    maxZ: light.position[2] + STORY41_TRAFFIC_LIGHT_COLLISION_HALF_EXTENTS_DEV
  }));

export const STORY41_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY41_STATION_COLLISION_BOXES_DEV,
  ...STORY41_BELT_COLLISION_BOXES_DEV,
  STORY41_EXTINGUISHER_COLLISION_BOX_DEV,
  ...STORY41_TRAFFIC_LIGHT_COLLISION_BOXES_DEV
];

export interface Story41SpawnPoseDev {
  readonly spawnId: string;
  readonly kitchenSide: Story41KitchenSide;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

const localSpawnSpecsDev = [
  { spawnId: 's41_spawn_left_1', kitchenSide: 'leftKitchen', localX: -0.7, localZ: 0, yaw: Math.PI / 2 },
  { spawnId: 's41_spawn_left_2', kitchenSide: 'leftKitchen', localX: 0.7, localZ: 0, yaw: Math.PI / 2 },
  { spawnId: 's41_spawn_right_1', kitchenSide: 'rightKitchen', localX: -0.7, localZ: 0, yaw: -Math.PI / 2 },
  { spawnId: 's41_spawn_right_2', kitchenSide: 'rightKitchen', localX: 0.7, localZ: 0, yaw: -Math.PI / 2 }
] as const;

export const STORY41_SPAWN_POSES_DEV: readonly Story41SpawnPoseDev[] = localSpawnSpecsDev.map((spawn) => {
  const offset = STORY41_AREA_OFFSETS_DEV[spawn.kitchenSide];
  return {
    spawnId: spawn.spawnId,
    kitchenSide: spawn.kitchenSide,
    x: offset.x + spawn.localX,
    y: 0,
    z: offset.z + spawn.localZ,
    yaw: spawn.yaw
  };
});

export const STORY41_TRAFFIC_TIMING_DEV = {
  greenNorthbound: {
    travelSeconds: 8.4,
    spawnEverySeconds: 6.2,
    initialPhaseSeconds: 0,
    vehicleLength: 1.8,
    vehicleWidth: 0.86
  },
  blueSouthbound: {
    travelSeconds: 8.8,
    spawnEverySeconds: 6.4,
    initialPhaseSeconds: 2.1,
    vehicleLength: 1.8,
    vehicleWidth: 0.86
  },
  status: 'authored DEV schedules only; no claim of matching source traffic-light or spawn cycle'
} as const;

const trafficStartZDev = STORY41_MOVEMENT_BOUNDS_DEV.maxZ + 3;
const trafficEndZDev = STORY41_MOVEMENT_BOUNDS_DEV.minZ - 3;
export const STORY41_TRAFFIC_LANES_DEV: readonly KitchenTrafficLane[] = [
  {
    id: 's41_green_northbound',
    start: { x: STORY41_ROAD_MARKINGS_DEV.vehicleLaneCentersX[0], z: trafficStartZDev },
    end: { x: STORY41_ROAD_MARKINGS_DEV.vehicleLaneCentersX[0], z: trafficEndZDev },
    floorY: 0.03,
    ...STORY41_TRAFFIC_TIMING_DEV.greenNorthbound,
    modelKey: 'story41_vehicle_green'
  },
  {
    id: 's41_blue_southbound',
    start: { x: STORY41_ROAD_MARKINGS_DEV.vehicleLaneCentersX[1], z: trafficEndZDev },
    end: { x: STORY41_ROAD_MARKINGS_DEV.vehicleLaneCentersX[1], z: trafficStartZDev },
    floorY: 0.03,
    ...STORY41_TRAFFIC_TIMING_DEV.blueSouthbound,
    modelKey: 'story41_vehicle_blue'
  }
] as const;

export const STORY41_ROUND_DURATION_POLICY_SECONDS = STORY41_ROUND_DURATION_SECONDS_OBSERVED;
export const STORY41_DISPOSAL_TARGET_STATUS =
  'standalone trash/bin count and belt-mouth disposal role unresolved; no trash station authored' as const;

export const STORY41_COURSE_METADATA = {
  courseId: STORY41_COURSE_ID,
  titleKo: STORY41_COURSE_TITLE_KO,
  recipeIds: STORY41_RECIPE_IDS,
  recipeStatus: STORY41_RECIPE_STATUS,
  timer: STORY41_TIMER_POLICY,
  washing: STORY41_WASHING_POLICY,
  initialContainerIds: STORY41_INITIAL_CONTAINER_IDS,
  initialPotCount: STORY41_INITIAL_POT_COUNT,
  initialPlateCount: STORY41_INITIAL_PLATE_COUNT,
  plateStacksDev: STORY41_PLATE_STACKS_DEV,
  fixedCrateIngredients: STORY41_FIXED_CRATE_INGREDIENTS,
  stations: STORY41_STATIONS_DEV,
  localStationsByKitchenDev: STORY41_LOCAL_STATIONS_BY_KITCHEN_DEV,
  stationCollisionBoxes: STORY41_STATION_COLLISION_BOXES_DEV,
  doubleSpanModelsDev: STORY41_DOUBLE_SPAN_MODELS_DEV,
  floorRectsDev: STORY41_FLOOR_RECTS_DEV,
  beltRegionsDev: STORY41_BELT_REGIONS_DEV,
  beltCollisionBoxesDev: STORY41_BELT_COLLISION_BOXES_DEV,
  beltCycleDev: STORY41_BELT_CYCLE_DEV,
  roadMarkingsDev: STORY41_ROAD_MARKINGS_DEV,
  movementBoundsDev: STORY41_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY41_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY41_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY41_SPAWN_POSES_DEV,
  trafficLanesDev: STORY41_TRAFFIC_LANES_DEV,
  trafficTimingDev: STORY41_TRAFFIC_TIMING_DEV,
  trafficLightPositionsDev: STORY41_TRAFFIC_LIGHT_POSITIONS_DEV,
  extinguisherStandDev: STORY41_EXTINGUISHER_STAND_DEV,
  extinguisherCollisionBoxDev: STORY41_EXTINGUISHER_COLLISION_BOX_DEV,
  trafficLightCollisionBoxesDev: STORY41_TRAFFIC_LIGHT_COLLISION_BOXES_DEV,
  collisionBoxesDev: STORY41_COLLISION_BOXES_DEV,
  disposalTargetStatus: STORY41_DISPOSAL_TARGET_STATUS,
  source: STORY41_SOURCE_METADATA
} as const;
