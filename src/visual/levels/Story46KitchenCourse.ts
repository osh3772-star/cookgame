/** Story 4-6 physical kitchen and station candidates authored from three mid-round stills. */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory46SpawnPose,
  STORY46_CENTRAL_CHANNEL_BOUNDS_DEV,
  STORY46_COURSE_ID,
  STORY46_CRATE_INGREDIENT_CANDIDATES,
  STORY46_CRATE_INGREDIENT_STATUS,
  STORY46_FLOOR_RECTS_DEV,
  STORY46_MOVEMENT_BOUNDS_DEV,
  STORY46_MOVING_SURFACES_DEV,
  STORY46_MOVING_SURFACE_STATUS,
  STORY46_RECIPE_CANDIDATE_IDS,
  STORY46_RECIPE_STATUS,
  STORY46_ROOM_BOUNDS_DEV,
  STORY46_SOURCE_METADATA,
  STORY46_SPAWN_POSES_DEV,
  STORY46_STATION_HALF_GRID_DEV,
  STORY46_SURFACE_IDS,
  STORY46_THROW_BOUNDS_DEV,
  STORY46_VIEW_BOUNDS_DEV,
  type Story46SpawnPoseDev
} from './Story46KitchenLayout';

export * from './Story46KitchenLayout';

export const STORY46_COURSE_TITLE_KO = '스토리 4-6 · 광산 주방';

export const STORY46_STATION_IDS = {
  west: {
    bunCrate: 's46_west_crate_burger_bun',
    beefCrate: 's46_west_crate_beef',
    sinkCandidate: 's46_west_sink_candidate',
    returnCandidate: 's46_west_plate_return_candidate',
    trashCandidate: 's46_west_trash_candidate'
  },
  innerWest: {
    board: 's46_inner_west_board',
    panHob: 's46_inner_west_pan_hob',
    plateOne: 's46_inner_west_plate_1',
    plateTwo: 's46_inner_west_plate_2'
  },
  innerEast: {
    board: 's46_inner_east_board',
    panHob: 's46_inner_east_pan_hob',
    plateOne: 's46_inner_east_plate_1',
    plateTwo: 's46_inner_east_plate_2'
  },
  east: {
    serving: 's46_east_serving_hatch',
    cheeseCrate: 's46_east_crate_cheese',
    lettuceCrate: 's46_east_crate_lettuce',
    tomatoCrate: 's46_east_crate_tomato'
  }
} as const;

export interface Story46StationSpecDev {
  readonly stationId: string;
  readonly labelKo: string;
  readonly roleStatus: 'observed_role_candidate' | 'catalog_inferred' | 'unresolved_fixture';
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

function station(
  stationId: string,
  labelKo: string,
  roleStatus: Story46StationSpecDev['roleStatus'],
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  workY: number,
  rotationY = 0,
  options?: Pick<Story46StationSpecDev, 'defaultCrateIngredientId' | 'initialContainer'>
): Story46StationSpecDev {
  const half = STORY46_STATION_HALF_GRID_DEV;
  return {
    stationId,
    labelKo,
    roleStatus,
    simKind,
    equipmentKey,
    x,
    z,
    workY,
    rotationY,
    colliderHalfX: half,
    colliderHalfZ: half,
    ...(options?.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

/** Stable IDs and authored workpoints for the shared kitchen scene; exact mapping remains provisional. */
export const STORY46_STATION_SPECS_DEV: readonly Story46StationSpecDev[] = [
  station(STORY46_STATION_IDS.west.bunCrate, '번 상자 (후보)', 'catalog_inferred', 'ingredient_crate', 'crate', -4.9, -2.1, 0.8, 0, {
    defaultCrateIngredientId: 'burger_bun'
  }),
  station(STORY46_STATION_IDS.west.beefCrate, '소고기 상자 (후보)', 'catalog_inferred', 'ingredient_crate', 'crate', -4.9, -1.4, 0.8, 0, {
    defaultCrateIngredientId: 'beef'
  }),
  station(STORY46_STATION_IDS.west.sinkCandidate, '싱크대 후보 (미확정)', 'unresolved_fixture', 'sink', 'sink', -4.9, 0.7, 0.82, Math.PI / 2),
  station(STORY46_STATION_IDS.west.returnCandidate, '접시 반환대 후보 (미확정)', 'unresolved_fixture', 'return_station', 'return', -4.9, 1.4, 0.84, Math.PI / 2),
  station(STORY46_STATION_IDS.west.trashCandidate, '폐기대 후보 (미확정)', 'unresolved_fixture', 'trash_bin', 'counter', -4.9, 2.1, 0.82, Math.PI / 2),

  station(STORY46_STATION_IDS.innerWest.plateOne, '접시 작업대 1 (후보)', 'observed_role_candidate', 'counter', 'counter', -1.4, -1.4, 0.8, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  station(STORY46_STATION_IDS.innerWest.panHob, '팬 화구 1 (후보)', 'observed_role_candidate', 'hob', 'pan_hob', -1.4, -0.7, 0.864, 0, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  station(STORY46_STATION_IDS.innerWest.board, '좌측 도마 후보', 'observed_role_candidate', 'chopping_board', 'chopping_board', -1.4, 0.7, 0.84),
  station(STORY46_STATION_IDS.innerWest.plateTwo, '접시 작업대 2 (후보)', 'observed_role_candidate', 'counter', 'counter', -1.4, 1.4, 0.8, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  station(STORY46_STATION_IDS.innerEast.plateOne, '접시 작업대 3 (후보)', 'observed_role_candidate', 'counter', 'counter', 1.4, -1.4, 0.8, 0, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  station(STORY46_STATION_IDS.innerEast.panHob, '팬 화구 2 (후보)', 'observed_role_candidate', 'hob', 'pan_hob', 1.4, -0.7, 0.864, 0, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  station(STORY46_STATION_IDS.innerEast.board, '우측 도마 후보', 'observed_role_candidate', 'chopping_board', 'chopping_board', 1.4, 0.7, 0.84),
  station(STORY46_STATION_IDS.innerEast.plateTwo, '접시 작업대 4 (후보)', 'observed_role_candidate', 'counter', 'counter', 1.4, 1.4, 0.8, 0, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),

  station(STORY46_STATION_IDS.east.serving, '배식대 후보', 'observed_role_candidate', 'serving_station', 'serving', 4.9, -2.1, 0.869, -Math.PI / 2),
  station(STORY46_STATION_IDS.east.cheeseCrate, '치즈 상자 (후보)', 'catalog_inferred', 'ingredient_crate', 'crate', 4.9, -1.4, 0.8, -Math.PI / 2, {
    defaultCrateIngredientId: 'cheese'
  }),
  station(STORY46_STATION_IDS.east.lettuceCrate, '양상추 상자 (후보)', 'catalog_inferred', 'ingredient_crate', 'crate', 4.9, -0.7, 0.8, -Math.PI / 2, {
    defaultCrateIngredientId: 'lettuce'
  }),
  station(STORY46_STATION_IDS.east.tomatoCrate, '토마토 상자 (후보)', 'catalog_inferred', 'ingredient_crate', 'crate', 4.9, 0, 0.8, -Math.PI / 2, {
    defaultCrateIngredientId: 'tomato'
  })
];

function toPlacement(spec: Story46StationSpecDev): Kitchen34StationPlacement {
  const position: Vec3Tuple = [spec.x, 0, spec.z];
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

export const STORY46_STATIONS_DEV: readonly Kitchen34StationPlacement[] =
  STORY46_STATION_SPECS_DEV.map(toPlacement);

function stationCollider(spec: Story46StationSpecDev): StaticBoxXZ {
  return {
    id: spec.stationId,
    minX: spec.x - spec.colliderHalfX,
    maxX: spec.x + spec.colliderHalfX,
    minZ: spec.z - spec.colliderHalfZ,
    maxZ: spec.z + spec.colliderHalfZ
  };
}

export const STORY46_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY46_STATION_SPECS_DEV.map(stationCollider);

export const STORY46_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  {
    id: 's46_wall_west',
    minX: STORY46_ROOM_BOUNDS_DEV.minX,
    maxX: STORY46_MOVEMENT_BOUNDS_DEV.minX,
    minZ: STORY46_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY46_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's46_wall_east',
    minX: STORY46_MOVEMENT_BOUNDS_DEV.maxX,
    maxX: STORY46_ROOM_BOUNDS_DEV.maxX,
    minZ: STORY46_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY46_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's46_wall_north',
    minX: STORY46_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY46_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY46_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY46_MOVEMENT_BOUNDS_DEV.minZ
  },
  {
    id: 's46_wall_south',
    minX: STORY46_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY46_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY46_MOVEMENT_BOUNDS_DEV.maxZ,
    maxZ: STORY46_ROOM_BOUNDS_DEV.maxZ
  }
];

export const STORY46_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY46_STATION_COLLISION_BOXES_DEV,
  ...STORY46_WALL_COLLISION_BOXES_DEV
];

export function isStory46CourseWalkable(x: number, z: number): boolean {
  return (
    x >= STORY46_MOVEMENT_BOUNDS_DEV.minX &&
    x <= STORY46_MOVEMENT_BOUNDS_DEV.maxX &&
    z >= STORY46_MOVEMENT_BOUNDS_DEV.minZ &&
    z <= STORY46_MOVEMENT_BOUNDS_DEV.maxZ &&
    STORY46_FLOOR_RECTS_DEV.some(
      (rect) => x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ
    )
  );
}

export function getStory46CourseSpawnPose(actorId: string): Story46SpawnPoseDev {
  return getStory46SpawnPose(actorId);
}

export const STORY46_INITIAL_CONTAINER_IDS_DEV = [
  'pan_1',
  'pan_2',
  'plate_1',
  'plate_2',
  'plate_3',
  'plate_4'
] as const;
export const STORY46_INITIAL_CONTAINER_STATUS =
  'Two pans and four plates are DEV station placeholders; opening inventory and placement are not shown.' as const;

export const STORY46_INITIAL_ORDER_RECIPE_IDS: readonly string[] | null = null;
export const STORY46_INITIAL_ORDER_STATUS =
  'All reference frames are mid-round; no opening queue is assigned.' as const;

export const STORY46_WASHING_POLICY_DEV = {
  status: 'unresolved',
  candidateSinkStationId: STORY46_STATION_IDS.west.sinkCandidate,
  candidateDirtyPlateReturnStationId: STORY46_STATION_IDS.west.returnCandidate,
  washDurationTicks: null,
  note: 'Fixture types and washing/return behavior cannot be confirmed from the stills.'
} as const;

export const STORY46_COURSE_METADATA = {
  courseId: STORY46_COURSE_ID,
  titleKo: STORY46_COURSE_TITLE_KO,
  source: STORY46_SOURCE_METADATA,
  recipeCandidateIds: STORY46_RECIPE_CANDIDATE_IDS,
  recipeStatus: STORY46_RECIPE_STATUS,
  crateIngredientCandidates: STORY46_CRATE_INGREDIENT_CANDIDATES,
  crateIngredientStatus: STORY46_CRATE_INGREDIENT_STATUS,
  roomBoundsDev: STORY46_ROOM_BOUNDS_DEV,
  movementBoundsDev: STORY46_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY46_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY46_VIEW_BOUNDS_DEV,
  floorRectsDev: STORY46_FLOOR_RECTS_DEV,
  centralChannelBoundsDev: STORY46_CENTRAL_CHANNEL_BOUNDS_DEV,
  surfaceIds: STORY46_SURFACE_IDS,
  movingSurfacesDev: STORY46_MOVING_SURFACES_DEV,
  movingSurfaceStatus: STORY46_MOVING_SURFACE_STATUS,
  stationSpecsDev: STORY46_STATION_SPECS_DEV,
  stations: STORY46_STATIONS_DEV,
  stationCollisionBoxesDev: STORY46_STATION_COLLISION_BOXES_DEV,
  collisionBoxesDev: STORY46_COLLISION_BOXES_DEV,
  spawnPosesDev: STORY46_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY46_INITIAL_CONTAINER_IDS_DEV,
  initialContainerStatus: STORY46_INITIAL_CONTAINER_STATUS,
  initialOrderRecipeIds: STORY46_INITIAL_ORDER_RECIPE_IDS,
  initialOrderStatus: STORY46_INITIAL_ORDER_STATUS,
  washingPolicyDev: STORY46_WASHING_POLICY_DEV
} as const;
