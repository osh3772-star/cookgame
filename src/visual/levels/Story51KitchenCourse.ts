import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  getStory51SpawnPose,
  isStory51PointWalkable,
  STORY51_COURSE_ID,
  STORY51_COURSE_TITLE_KO,
  STORY51_CRATE_INGREDIENT_STATUS,
  STORY51_CRATE_INGREDIENTS,
  STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY51_FIXED_STATION_SLOTS_DEV,
  STORY51_FLOOR_RECTS_DEV,
  STORY51_INITIAL_CONTAINER_IDS,
  STORY51_INITIAL_ORDER_RECIPE_IDS_DEV,
  STORY51_INITIAL_PLATE_COUNT_OBSERVED,
  STORY51_MOVEMENT_BOUNDS_DEV,
  STORY51_MOVING_SURFACES_DEV,
  STORY51_OFF_FLOOR_HAZARD,
  STORY51_PLATE_STACK_STATUS,
  STORY51_RAFT_CONTROL_POLICY_DEV,
  STORY51_RAFT_SPINE_SLOTS_DEV,
  STORY51_RAFT_TRAVEL_BOUNDS_X_DEV,
  STORY51_RECIPE_IDS,
  STORY51_RECIPE_STATUS,
  STORY51_ROOM_BOUNDS_DEV,
  STORY51_ROUND_DURATION_SECONDS_DEV,
  STORY51_SOURCE_METADATA,
  STORY51_SPAWN_POSES_DEV,
  STORY51_STATION_HALF_GRID_DEV,
  STORY51_STATION_IDS,
  STORY51_THROW_BOUNDS_DEV,
  STORY51_VIEW_BOUNDS_DEV,
  type Story51FixedStationSlotDev,
  type Story51RaftSpineSlotDev
} from './Story51KitchenLayout';

export * from './Story51KitchenLayout';

const INGREDIENT_LABELS: Readonly<Record<string, string>> = {
  burger_bun: '버거 번',
  nori: '김',
  rice: '쌀',
  cucumber: '오이',
  beef: '소고기',
  fish: '생선'
};

const BANK_LABELS = {
  leftBank: '왼쪽',
  rightBank: '오른쪽'
} as const;

function workYFor(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'hob':
      return 0.864;
    case 'serving_station':
      return 0.869;
    case 'sink':
      return 0.82;
    case 'chopping_board':
    case 'return_station':
    case 'trash_bin':
      return 0.84;
    default:
      return 0.8;
  }
}

function fixedSimKind(slot: Story51FixedStationSlotDev): Kitchen34StationPlacement['simKind'] {
  switch (slot.role) {
    case 'hob':
      return 'hob';
    case 'crate':
      return 'ingredient_crate';
    case 'chopping_board':
      return 'chopping_board';
    case 'sink':
      return 'sink';
    case 'serving_station':
      return 'serving_station';
    case 'dirty_plate_return':
      return 'return_station';
    case 'trash_bin':
      return 'trash_bin';
    default:
      return 'counter';
  }
}

function fixedEquipmentKey(
  slot: Story51FixedStationSlotDev
): Kitchen34StationPlacement['equipmentKey'] {
  switch (slot.role) {
    case 'hob':
      return slot.initialContainer?.kind === 'pan' ? 'pan_hob' : 'hob';
    case 'crate':
      return 'crate';
    case 'chopping_board':
      return 'chopping_board';
    case 'sink':
      return 'sink';
    case 'serving_station':
      return 'serving';
    case 'dirty_plate_return':
      return 'return';
    default:
      return 'counter';
  }
}

function fixedInitialContainer(
  slot: Story51FixedStationSlotDev
): Kitchen34StationPlacement['initialContainer'] {
  const container = slot.initialContainer;
  if (!container || container.kind === 'extinguisher') return undefined;
  return {
    containerId: container.containerId,
    kind: container.kind
  };
}

function fixedLabel(slot: Story51FixedStationSlotDev): string {
  const bank = BANK_LABELS[slot.surfaceId];
  switch (slot.role) {
    case 'hob':
      return slot.initialContainer?.kind === 'pan' ? `${bank} 팬 화구` : `${bank} 냄비 화구`;
    case 'crate':
      return `${INGREDIENT_LABELS[slot.crateIngredient ?? ''] ?? '재료'} 상자`;
    case 'chopping_board':
      return `${bank} 도마`;
    case 'sink':
      return '싱크대';
    case 'serving_station':
      return '배식구';
    case 'dirty_plate_return':
      return '접시 반환대';
    case 'trash_bin':
      return '쓰레기통';
    case 'extinguisher_counter':
      return '소화기 거치대';
    default:
      return `${bank} 작업대`;
  }
}

function fixedStation(slot: Story51FixedStationSlotDev): Kitchen34StationPlacement {
  const simKind = fixedSimKind(slot);
  const equipmentKey = fixedEquipmentKey(slot);
  const [workX, workZ] = slot.workPointXZ;
  const initialContainer = fixedInitialContainer(slot);
  const position: Vec3Tuple = [slot.x, slot.y, slot.z];
  const workPoint: Vec3Tuple = [workX, workYFor(simKind), workZ];
  return {
    stationId: slot.stationId,
    labelKo: fixedLabel(slot),
    simKind,
    equipmentKey,
    position,
    workPoint,
    rotationY: slot.rotationY,
    ...(slot.crateIngredient ? { defaultCrateIngredientId: slot.crateIngredient } : {}),
    ...(initialContainer ? { initialContainer } : {})
  };
}

function raftLabel(slot: Story51RaftSpineSlotDev): string {
  if (slot.role === 'raft_joystick_console') return '뗏목 조이스틱';
  if (slot.initialContainer?.kind === 'plate') return '뗏목 접시 작업대';
  return '뗏목 작업대';
}

function raftStation(slot: Story51RaftSpineSlotDev): Kitchen34StationPlacement {
  const [workX, workZ] = slot.localWorkPointsXZ[0];
  const position: Vec3Tuple = [slot.localX, slot.localY, slot.localZ];
  const workPoint: Vec3Tuple = [workX, workYFor('counter'), workZ];
  return {
    stationId: slot.stationId,
    labelKo: raftLabel(slot),
    simKind: 'counter',
    equipmentKey: 'counter',
    position,
    workPoint,
    rotationY: slot.rotationY,
    ...(slot.initialContainer
      ? {
          initialContainer: {
            containerId: slot.initialContainer.containerId,
            kind: slot.initialContainer.kind
          }
        }
      : {})
  };
}

function offsetStation(
  station: Kitchen34StationPlacement,
  offsetX: number
): Kitchen34StationPlacement {
  const position: Vec3Tuple = [
    station.position[0] + offsetX,
    station.position[1],
    station.position[2]
  ];
  const workPoint: Vec3Tuple = [
    station.workPoint[0] + offsetX,
    station.workPoint[1],
    station.workPoint[2]
  ];
  return {
    ...station,
    position,
    workPoint
  };
}

export const STORY51_FIXED_STATIONS_DEV: readonly Kitchen34StationPlacement[] =
  STORY51_FIXED_STATION_SLOTS_DEV.map(fixedStation);

export const STORY51_RAFT_STATIONS_LOCAL_DEV: readonly Kitchen34StationPlacement[] =
  STORY51_RAFT_SPINE_SLOTS_DEV.map(raftStation);

export const STORY51_INITIAL_RAFT_OFFSET_X_DEV =
  STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX;

export const STORY51_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...STORY51_FIXED_STATIONS_DEV,
  ...STORY51_RAFT_STATIONS_LOCAL_DEV.map((station) =>
    offsetStation(station, STORY51_INITIAL_RAFT_OFFSET_X_DEV)
  )
];

function stationCollider(station: Kitchen34StationPlacement): StaticBoxXZ {
  const [halfX, halfZ] =
    STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId] ?? [
      STORY51_STATION_HALF_GRID_DEV,
      STORY51_STATION_HALF_GRID_DEV
    ];
  return {
    id: station.stationId,
    minX: station.position[0] - halfX,
    maxX: station.position[0] + halfX,
    minZ: station.position[2] - halfZ,
    maxZ: station.position[2] + halfZ
  };
}

export const STORY51_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY51_FIXED_STATIONS_DEV.map(stationCollider);

export const STORY51_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  {
    id: 's51_wall_west',
    minX: STORY51_ROOM_BOUNDS_DEV.minX,
    maxX: STORY51_MOVEMENT_BOUNDS_DEV.minX,
    minZ: STORY51_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY51_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's51_wall_east',
    minX: STORY51_MOVEMENT_BOUNDS_DEV.maxX,
    maxX: STORY51_ROOM_BOUNDS_DEV.maxX,
    minZ: STORY51_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY51_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's51_wall_north',
    minX: STORY51_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY51_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY51_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY51_MOVEMENT_BOUNDS_DEV.minZ
  },
  {
    id: 's51_wall_south',
    minX: STORY51_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY51_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY51_MOVEMENT_BOUNDS_DEV.maxZ,
    maxZ: STORY51_ROOM_BOUNDS_DEV.maxZ
  }
];

export const STORY51_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY51_STATION_COLLISION_BOXES_DEV,
  ...STORY51_WALL_COLLISION_BOXES_DEV
];

export function isStory51CourseWalkable(x: number, z: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= STORY51_MOVEMENT_BOUNDS_DEV.minX &&
    x <= STORY51_MOVEMENT_BOUNDS_DEV.maxX &&
    z >= STORY51_MOVEMENT_BOUNDS_DEV.minZ &&
    z <= STORY51_MOVEMENT_BOUNDS_DEV.maxZ &&
    isStory51PointWalkable(x, z)
  );
}

export function getStory51CourseSpawnPose(actorId: string): IslandPlanarPose {
  const pose = getStory51SpawnPose(actorId);
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

export const STORY51_COURSE_INITIAL_CONTAINER_IDS_DEV = [
  'pot_1',
  'pot_2',
  'pan_1',
  'pan_2',
  'plate_1',
  'plate_2',
  'plate_3'
] as const;

export const STORY51_WASHING_POLICY_DEV = {
  requiredObserved: true,
  sinkStationId: STORY51_STATION_IDS.rightBank.sink,
  dirtyPlateReturnStationId: STORY51_STATION_IDS.rightBank.dirtyPlateReturn,
  washDurationTicks: null,
  returnDelayTicks: null,
  status:
    'sink and dirty-plate return are present; exact washing and return-delay timings remain unmeasured DEV'
} as const;

export const STORY51_TIMER_POLICY_DEV = {
  durationSecondsDev: STORY51_ROUND_DURATION_SECONDS_DEV,
  observedSamples: ['04:00', '01:24', '00:00'],
  startRule: 'normal_round_countdown_dev',
  status:
    'supplied frames show 04:00 READY, 01:24 and 00:00; exact playback scrub and start rule remain DEV'
} as const;

export const STORY51_COURSE_READINESS = {
  status: 'playable_dev',
  missing: []
} as const;

export const STORY51_COURSE_METADATA = {
  courseId: STORY51_COURSE_ID,
  titleKo: STORY51_COURSE_TITLE_KO,
  source: STORY51_SOURCE_METADATA,
  recipeIds: STORY51_RECIPE_IDS,
  recipeStatus: STORY51_RECIPE_STATUS,
  crateIngredients: STORY51_CRATE_INGREDIENTS,
  crateIngredientStatus: STORY51_CRATE_INGREDIENT_STATUS,
  initialOrderRecipeIdsDev: STORY51_INITIAL_ORDER_RECIPE_IDS_DEV,
  initialContainerIdsObserved: STORY51_INITIAL_CONTAINER_IDS,
  initialContainerIdsDev: STORY51_COURSE_INITIAL_CONTAINER_IDS_DEV,
  initialPlateCount: STORY51_INITIAL_PLATE_COUNT_OBSERVED,
  plateStackStatus: STORY51_PLATE_STACK_STATUS,
  roomBoundsDev: STORY51_ROOM_BOUNDS_DEV,
  movementBoundsDev: STORY51_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY51_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY51_VIEW_BOUNDS_DEV,
  floorRectsDev: STORY51_FLOOR_RECTS_DEV,
  offFloorHazard: STORY51_OFF_FLOOR_HAZARD,
  movingSurfacesDev: STORY51_MOVING_SURFACES_DEV,
  raftControlPolicyDev: STORY51_RAFT_CONTROL_POLICY_DEV,
  fixedStations: STORY51_FIXED_STATIONS_DEV,
  raftStationsLocal: STORY51_RAFT_STATIONS_LOCAL_DEV,
  stations: STORY51_STATIONS_DEV,
  stationCollisionBoxesDev: STORY51_STATION_COLLISION_BOXES_DEV,
  collisionBoxesDev: STORY51_COLLISION_BOXES_DEV,
  spawnPosesDev: STORY51_SPAWN_POSES_DEV,
  washingPolicyDev: STORY51_WASHING_POLICY_DEV,
  timerPolicyDev: STORY51_TIMER_POLICY_DEV,
  readiness: STORY51_COURSE_READINESS
} as const;
