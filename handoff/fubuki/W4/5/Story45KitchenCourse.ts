/**
 * Development-authored Story 4-5 sushi kitchen course data, based on the three local reference stills.
 * Station placements, containers, collision extents, and policies are provisional, not retail measurements.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  getStory45SpawnPose,
  STORY45_COURSE_ID,
  STORY45_GEOMETRY_STATUS,
  STORY45_MOVEMENT_BOUNDS_DEV,
  STORY45_OBSERVED_RECIPE_IDS,
  STORY45_ROOM_BOUNDS_DEV,
  STORY45_SPAWN_POSES_DEV,
  STORY45_STATION_HALF_GRID_DEV,
  STORY45_STATION_IDS,
  STORY45_SURFACE_IDS,
  STORY45_THROW_BOUNDS_DEV,
  STORY45_VIEW_BOUNDS_DEV,
  STORY45_WALKABLE_RECTS_DEV,
  STORY45_SOURCE_METADATA,
  type Story45SpawnPoseDev
} from './Story45KitchenLayout';

export {
  getStory45SpawnPose,
  STORY45_COURSE_ID,
  STORY45_CRATE_INGREDIENTS,
  STORY45_CRATE_INGREDIENT_STATUS,
  STORY45_FLOOR_RECTS_DEV,
  STORY45_FLOOR_TOP_Y_DEV,
  STORY45_GEOMETRY_STATUS,
  STORY45_GRID_STEP_DEV,
  STORY45_MOVEMENT_BOUNDS_DEV,
  STORY45_OBSERVED_RECIPE_IDS,
  STORY45_OBSERVED_STATION_ROLES,
  STORY45_RECIPE_IDS,
  STORY45_RECIPE_STATUS,
  STORY45_ROOM_BOUNDS_DEV,
  STORY45_SPAWN_POSES_DEV,
  STORY45_STATION_IDS,
  STORY45_SURFACE_IDS,
  STORY45_THROW_BOUNDS_DEV,
  STORY45_TIMER_SAMPLES_OBSERVED,
  STORY45_VIEW_BOUNDS_DEV,
  STORY45_WALKABLE_RECTS_DEV,
  STORY45_SOURCE_METADATA
} from './Story45KitchenLayout';

export const STORY45_COURSE_TITLE_KO = '스토리 4-5 · 초밥 주방';

export interface Story45StationSpecDev {
  readonly stationId: string;
  readonly labelKo: string;
  readonly role: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly x: number;
  readonly z: number;
  readonly workY: number;
  readonly rotationY: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function station(
  stationId: string,
  labelKo: string,
  role: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  workY: number,
  rotationY = 0,
  options?: Pick<Story45StationSpecDev, 'defaultCrateIngredientId' | 'initialContainer'>
): Story45StationSpecDev {
  return {
    stationId,
    labelKo,
    role,
    simKind,
    equipmentKey,
    x,
    z,
    workY,
    rotationY,
    ...(options?.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

/** IDs are stable across consumers; positions and exact role assignments remain DEV. */
export const STORY45_STATION_SPECS_DEV: readonly Story45StationSpecDev[] = [
  station(STORY45_STATION_IDS.north.noriCrate, '김 상자', 'north supply / nori candidate', 'ingredient_crate', 'crate', -1.4, -3.5, 0.8, 0, {
    defaultCrateIngredientId: 'nori'
  }),
  station(STORY45_STATION_IDS.north.riceCrate, '쌀 상자', 'north supply / rice candidate', 'ingredient_crate', 'crate', -0.7, -3.5, 0.8, 0, {
    defaultCrateIngredientId: 'rice'
  }),
  station(STORY45_STATION_IDS.north.servingHatch, '초밥 배식대', 'north sushi service hatch', 'serving_station', 'serving', 0, -3.5, 0.869),
  station(STORY45_STATION_IDS.north.cleanPlate, '상단 깨끗한 접시 작업대', 'north plate surface', 'counter', 'counter', 0.7, -3.5, 0.8, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),

  station(STORY45_STATION_IDS.west.upperCounter, '좌측 상단 작업대', 'west counter run', 'counter', 'counter', -5.6, -2.1, 0.8, Math.PI / 2),
  station(STORY45_STATION_IDS.west.hotStation, '좌측 열 조리대', 'west hot-looking appliance; exact type unconfirmed', 'hob', 'hob', -5.6, -0.7, 0.864, Math.PI / 2, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  station(STORY45_STATION_IDS.west.lowerBoardOne, '좌측 도마 1', 'west/south chopping board', 'chopping_board', 'chopping_board', -4.2, 2.1, 0.84),
  station(STORY45_STATION_IDS.west.lowerBoardTwo, '좌측 도마 2', 'west/south chopping board', 'chopping_board', 'chopping_board', -3.5, 2.1, 0.84),

  station(STORY45_STATION_IDS.east.upperCounter, '우측 상단 작업대', 'east counter run', 'counter', 'counter', 5.6, -2.1, 0.8, -Math.PI / 2),
  station(STORY45_STATION_IDS.east.hotStation, '우측 열 조리대', 'east hot-looking appliance; exact type unconfirmed', 'hob', 'hob', 5.6, -0.7, 0.864, -Math.PI / 2, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  station(STORY45_STATION_IDS.east.sink, '우측 물받이 (역할 미확정)', 'east gray fixture / sink candidate', 'sink', 'sink', 5.6, 1.4, 0.8, -Math.PI / 2),
  station(STORY45_STATION_IDS.east.dirtyPlateReturn, '우측 접시 반환 후보', 'east gray fixture / dirty return candidate', 'return_station', 'return', 5.6, 2.1, 0.84, -Math.PI / 2),

  station(STORY45_STATION_IDS.south.cucumberCrate, '오이 상자', 'south ingredient box / cucumber candidate', 'ingredient_crate', 'crate', -0.7, 3.5, 0.8, Math.PI, {
    defaultCrateIngredientId: 'cucumber'
  }),
  station(STORY45_STATION_IDS.south.shrimpCrate, '새우 상자 (후보)', 'south ingredient box / shrimp candidate', 'ingredient_crate', 'crate', 0, 3.5, 0.8, Math.PI, {
    defaultCrateIngredientId: 'shrimp'
  }),
  station(STORY45_STATION_IDS.south.fishCrate, '생선 상자', 'south ingredient box / fish candidate', 'ingredient_crate', 'crate', 0.7, 3.5, 0.8, Math.PI, {
    defaultCrateIngredientId: 'fish'
  }),
  station(STORY45_STATION_IDS.south.cleanPlate, '하단 깨끗한 접시 작업대', 'south plate surface', 'counter', 'counter', 1.4, 3.5, 0.8, Math.PI, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  })
];

function placementFromSpec(spec: Story45StationSpecDev): Kitchen34StationPlacement {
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

/** Interactive stations consumed by the shared kitchen scene/controller. */
export const STORY45_STATIONS_DEV: readonly Kitchen34StationPlacement[] =
  STORY45_STATION_SPECS_DEV.map(placementFromSpec);

function stationBox(spec: Story45StationSpecDev): StaticBoxXZ {
  const half = STORY45_STATION_HALF_GRID_DEV;
  return {
    id: spec.stationId,
    minX: spec.x - half,
    maxX: spec.x + half,
    minZ: spec.z - half,
    maxZ: spec.z + half
  };
}

export const STORY45_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY45_STATION_SPECS_DEV.map(stationBox);

export const STORY45_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  {
    id: 's45_wall_west',
    minX: STORY45_ROOM_BOUNDS_DEV.minX,
    maxX: STORY45_MOVEMENT_BOUNDS_DEV.minX,
    minZ: STORY45_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY45_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's45_wall_east',
    minX: STORY45_MOVEMENT_BOUNDS_DEV.maxX,
    maxX: STORY45_ROOM_BOUNDS_DEV.maxX,
    minZ: STORY45_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY45_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's45_wall_north',
    minX: STORY45_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY45_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY45_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY45_MOVEMENT_BOUNDS_DEV.minZ
  },
  {
    id: 's45_wall_south',
    minX: STORY45_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY45_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY45_MOVEMENT_BOUNDS_DEV.maxZ,
    maxZ: STORY45_ROOM_BOUNDS_DEV.maxZ
  }
];

export const STORY45_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY45_STATION_COLLISION_BOXES_DEV,
  ...STORY45_WALL_COLLISION_BOXES_DEV
];

export function isStory45CourseWalkable(x: number, z: number): boolean {
  return (
    x >= STORY45_MOVEMENT_BOUNDS_DEV.minX &&
    x <= STORY45_MOVEMENT_BOUNDS_DEV.maxX &&
    z >= STORY45_MOVEMENT_BOUNDS_DEV.minZ &&
    z <= STORY45_MOVEMENT_BOUNDS_DEV.maxZ &&
    STORY45_WALKABLE_RECTS_DEV.some(
      (rect) => x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ
    )
  );
}

export function getStory45CourseSpawnPose(actorId: string): Story45SpawnPoseDev {
  return getStory45SpawnPose(actorId);
}

export const STORY45_INITIAL_CONTAINER_IDS_DEV = ['plate_1', 'plate_2', 'pot_1', 'pot_2'] as const;
export const STORY45_INITIAL_CONTAINER_STATUS =
  'Two plates and two pots are DEV placeholders on candidate surfaces; visible item counts and exact starting placement are unmeasured.' as const;

export const STORY45_INITIAL_ORDER_RECIPE_IDS: readonly string[] | null = null;
export const STORY45_INITIAL_ORDER_STATUS =
  'No opening frame was captured; observed ticket recipe IDs are not asserted as the initial queue.' as const;

export const STORY45_TIMER_POLICY_DEV = {
  durationSeconds: null,
  observedSamples: STORY45_SOURCE_METADATA.timerSamples,
  status: 'The stills show 02:43, 02:16 and 00:43; round duration and countdown start are unresolved.'
} as const;

export const STORY45_WASHING_POLICY_DEV = {
  status: 'unresolved',
  candidateSinkStationId: STORY45_STATION_IDS.east.sink,
  candidateDirtyPlateReturnStationId: STORY45_STATION_IDS.east.dirtyPlateReturn,
  washDurationTicks: null,
  note: 'East fixtures are not legible enough to confirm sink/return roles or wash timing.'
} as const;

export const STORY45_COURSE_METADATA = {
  courseId: STORY45_COURSE_ID,
  titleKo: STORY45_COURSE_TITLE_KO,
  source: STORY45_SOURCE_METADATA,
  recipeIdsObserved: STORY45_OBSERVED_RECIPE_IDS,
  geometryStatus: STORY45_GEOMETRY_STATUS,
  roomBoundsDev: STORY45_ROOM_BOUNDS_DEV,
  walkableRectsDev: STORY45_WALKABLE_RECTS_DEV,
  throwBoundsDev: STORY45_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY45_VIEW_BOUNDS_DEV,
  surfaceIds: STORY45_SURFACE_IDS,
  stationIds: STORY45_STATION_IDS,
  stations: STORY45_STATIONS_DEV,
  stationSpecsDev: STORY45_STATION_SPECS_DEV,
  stationCollisionBoxesDev: STORY45_STATION_COLLISION_BOXES_DEV,
  collisionBoxesDev: STORY45_COLLISION_BOXES_DEV,
  spawnPosesDev: STORY45_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY45_INITIAL_CONTAINER_IDS_DEV,
  initialContainerStatus: STORY45_INITIAL_CONTAINER_STATUS,
  initialOrderRecipeIds: STORY45_INITIAL_ORDER_RECIPE_IDS,
  initialOrderStatus: STORY45_INITIAL_ORDER_STATUS,
  timerPolicyDev: STORY45_TIMER_POLICY_DEV,
  washingPolicyDev: STORY45_WASHING_POLICY_DEV
} as const;
