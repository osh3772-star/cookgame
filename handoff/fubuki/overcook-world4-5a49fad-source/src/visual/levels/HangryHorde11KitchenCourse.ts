import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  HORDE11_SOUP_BOIL_TICKS_DEV,
  HORDE11_SOUP_POT_CAPACITY_DEV,
  horde11SoupPolicyPatch
} from './HangryHorde11SoupKitchen';
import {
  HANGRY_HORDE11_COURSE_ID,
  HANGRY_HORDE11_COURSE_PRESET_FRAGMENT_DEV,
  HANGRY_HORDE11_COURSE_TITLE_KO,
  HANGRY_HORDE11_CRATE_INGREDIENTS,
  HANGRY_HORDE11_FLOOR_RECTS_DEV,
  HANGRY_HORDE11_INFERRED_STATIONS_STATUS,
  HANGRY_HORDE11_INITIAL_CONTAINER_IDS,
  HANGRY_HORDE11_INITIAL_ORDER_RECIPE_IDS,
  HANGRY_HORDE11_INITIAL_PLATE_COUNT,
  HANGRY_HORDE11_INITIAL_POT_COUNT,
  HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV,
  HANGRY_HORDE11_ORDER_STATUS,
  HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV,
  HANGRY_HORDE11_PREP_STATION_MOUNT_CLASS,
  HANGRY_HORDE11_PREP_STATION_MOUNT_STATUS,
  HANGRY_HORDE11_RECIPE_CANDIDATES,
  HANGRY_HORDE11_RECIPE_CATALOG_STATUS,
  HANGRY_HORDE11_RECIPE_IDS,
  HANGRY_HORDE11_RECIPE_STATUS,
  HANGRY_HORDE11_REFERENCE_ONLY_SOUP_COMBOS,
  HANGRY_HORDE11_SOURCE_METADATA,
  HANGRY_HORDE11_SOUTH_TABLE_COLLIDER_DEV,
  HANGRY_HORDE11_SOUTH_TABLE_DEV,
  HANGRY_HORDE11_STATION_HALF_GRID_DEV,
  HANGRY_HORDE11_STATION_IDS,
  HANGRY_HORDE11_SUPPORTED_PREP_VEGETABLES,
  HANGRY_HORDE11_THROW_BOUNDS_DEV,
  HANGRY_HORDE11_TIMER_POLICY_DEV,
  HANGRY_HORDE11_VIEW_BOUNDS_DEV,
  HANGRY_HORDE11_VISIBLE_BOWL_STACK_COUNT_DEV,
  HANGRY_HORDE11_WALKABLE_RECTS_DEV,
  HANGRY_HORDE11_WASHING_POLICY_DEV
} from './HangryHorde11KitchenLayout';

export * from './HangryHorde11KitchenLayout';

export const HANGRY_HORDE11_STATION_MODEL_TARGET_XZ_DEV = 0.7;

export interface HangryHorde11StationSpecDev {
  readonly stationId: string;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly colliderHalfX: number;
  readonly colliderHalfZ: number;
  readonly workY: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function stationSpec(
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  options: {
    readonly rotationY?: number;
    readonly colliderHalfX?: number;
    readonly colliderHalfZ?: number;
    readonly workY?: number;
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  } = {}
): HangryHorde11StationSpecDev {
  const defaultWorkY =
    simKind === 'hob'
      ? 0.864
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'sink' || simKind === 'return_station'
          ? 0.84
          : simKind === 'ingredient_crate'
            ? 0.8
            : 0.8;
  return {
    stationId,
    labelKo,
    simKind,
    equipmentKey,
    x,
    z,
    rotationY: options.rotationY ?? 0,
    colliderHalfX: options.colliderHalfX ?? HANGRY_HORDE11_STATION_HALF_GRID_DEV,
    colliderHalfZ: options.colliderHalfZ ?? HANGRY_HORDE11_STATION_HALF_GRID_DEV,
    workY: options.workY ?? defaultWorkY,
    ...(options.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

const prepSpec: HangryHorde11StationSpecDev = stationSpec(
  HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.stationId,
  HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.labelKo,
  HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.simKind,
  HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.equipmentKey,
  HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.x,
  HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.z,
  {
    rotationY: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.rotationY,
    colliderHalfX: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.colliderHalfX,
    colliderHalfZ: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.colliderHalfZ,
    workY: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.workY
  }
);

const crateSpecs: readonly HangryHorde11StationSpecDev[] = [
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.potatoCrate,
    '감자 상자',
    'ingredient_crate',
    'crate',
    -4.9,
    -2.1,
    { colliderHalfX: 0.6, colliderHalfZ: 0.6, defaultCrateIngredientId: 'potato' }
  ),
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.onionCrate,
    '양파 상자',
    'ingredient_crate',
    'crate',
    -3.6,
    -2.1,
    { colliderHalfX: 0.6, colliderHalfZ: 0.6, defaultCrateIngredientId: 'onion' }
  ),
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.carrotCrate,
    '당근 상자',
    'ingredient_crate',
    'crate',
    -4.9,
    -0.8,
    { colliderHalfX: 0.6, colliderHalfZ: 0.6, defaultCrateIngredientId: 'carrot' }
  ),
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.leekCrate,
    '긴 파·리크 상자',
    'ingredient_crate',
    'crate',
    -3.6,
    -0.8,
    { colliderHalfX: 0.6, colliderHalfZ: 0.6, defaultCrateIngredientId: 'leek' }
  )
];

const soupHobSpecs: readonly HangryHorde11StationSpecDev[] = [
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.soupHob1,
    '수프 냄비 화구 1',
    'hob',
    'hob',
    2.45,
    -2.1,
    {
      colliderHalfX: 0.6,
      colliderHalfZ: 0.6,
      initialContainer: { containerId: 'pot_1', kind: 'pot' }
    }
  ),
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.soupHob2,
    '수프 냄비 화구 2',
    'hob',
    'hob',
    3.75,
    -2.1,
    {
      colliderHalfX: 0.6,
      colliderHalfZ: 0.6,
      initialContainer: { containerId: 'pot_2', kind: 'pot' }
    }
  )
];

const southTableSpecs: readonly HangryHorde11StationSpecDev[] = [
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.cleanBowl1,
    '깨끗한 그릇 1 (접시 대체)',
    'counter',
    'counter',
    -1.4,
    1.4,
    { initialContainer: { containerId: 'plate_1', kind: 'plate' } }
  ),
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.cleanBowl2,
    '깨끗한 그릇 2 (접시 대체)',
    'counter',
    'counter',
    -0.7,
    1.4,
    { initialContainer: { containerId: 'plate_2', kind: 'plate' } }
  ),
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.dirtyBowlReturn,
    '더러운 그릇 반환대 (추론)',
    'return_station',
    'return',
    -2.1,
    1.4
  ),
  stationSpec(
    HANGRY_HORDE11_STATION_IDS.sink,
    '싱크대',
    'sink',
    'sink',
    2.1,
    1.4
  )
];

const servingSpec: HangryHorde11StationSpecDev = stationSpec(
  HANGRY_HORDE11_STATION_IDS.servingHatch,
  '배식구 (남쪽 아치 추론)',
  'serving_station',
  'serving',
  0,
  3.15,
  { rotationY: Math.PI, colliderHalfX: 0.7, colliderHalfZ: 0.35 }
);

export const HANGRY_HORDE11_STATION_SPECS_DEV: readonly HangryHorde11StationSpecDev[] = [
  prepSpec,
  ...crateSpecs,
  ...soupHobSpecs,
  ...southTableSpecs,
  servingSpec
];

function placement(spec: HangryHorde11StationSpecDev): Kitchen34StationPlacement {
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

function stationCollider(spec: HangryHorde11StationSpecDev): StaticBoxXZ {
  return {
    id: spec.stationId,
    minX: Number((spec.x - spec.colliderHalfX).toFixed(4)),
    maxX: Number((spec.x + spec.colliderHalfX).toFixed(4)),
    minZ: Number((spec.z - spec.colliderHalfZ).toFixed(4)),
    maxZ: Number((spec.z + spec.colliderHalfZ).toFixed(4))
  };
}

export const HANGRY_HORDE11_STATIONS: readonly Kitchen34StationPlacement[] =
  HANGRY_HORDE11_STATION_SPECS_DEV.map(placement);

export const HANGRY_HORDE11_STATION_COLLIDERS_DEV: readonly StaticBoxXZ[] =
  HANGRY_HORDE11_STATION_SPECS_DEV.map(stationCollider);

export const HANGRY_HORDE11_COLLIDERS_DEV: readonly StaticBoxXZ[] = [
  ...HANGRY_HORDE11_STATION_COLLIDERS_DEV,
  HANGRY_HORDE11_SOUTH_TABLE_COLLIDER_DEV
];

export interface HangryHorde11PrepStationMountDev {
  readonly stationId: string;
  readonly supportedVegetableIds: readonly string[];
  readonly mountClassName: string;
  readonly mountStatus: string;
  readonly interactionContract: string;
}

export const HANGRY_HORDE11_PREP_STATION_MOUNT_DEV: HangryHorde11PrepStationMountDev = {
  stationId: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.stationId,
  supportedVegetableIds: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.supportedVegetableIds,
  mountClassName: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.mountClassName,
  mountStatus: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.mountStatus,
  interactionContract: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.interactionContract
};

export const HANGRY_HORDE11_PREP_STATION_PLACEMENT_DEV: Kitchen34StationPlacement =
  placement(prepSpec);

export const HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV = horde11SoupPolicyPatch(
  HANGRY_HORDE11_RECIPE_CANDIDATES,
  HORDE11_SOUP_POT_CAPACITY_DEV,
  HORDE11_SOUP_BOIL_TICKS_DEV
);

export const HANGRY_HORDE11_DOUBLE_SPAN_MODELS_DEV = {
  [HANGRY_HORDE11_STATION_IDS.servingHatch]: {
    spanX: 1.4,
    spanZ: 0.7,
    rotationY: Math.PI
  }
} as const;

export interface HangryHorde11SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export const HANGRY_HORDE11_SPAWN_POSES_DEV: readonly HangryHorde11SpawnPoseDev[] = [
  { spawnId: 'horde11_spawn_1', x: -1.4, y: 0, z: 2.45, yaw: Math.PI },
  { spawnId: 'horde11_spawn_2', x: 1.4, y: 0, z: 2.45, yaw: Math.PI },
  { spawnId: 'horde11_spawn_3', x: -2.8, y: 0, z: 2.45, yaw: Math.PI },
  { spawnId: 'horde11_spawn_4', x: 2.8, y: 0, z: 2.45, yaw: Math.PI }
];

export function getHangryHorde11SpawnPose(actorId: string): HangryHorde11SpawnPoseDev {
  const suffix = Number(actorId.match(/(\d+)$/)?.[1] ?? 1);
  const safeIndex = Number.isFinite(suffix)
    ? Math.max(0, Math.floor(suffix) - 1) % HANGRY_HORDE11_SPAWN_POSES_DEV.length
    : 0;
  return HANGRY_HORDE11_SPAWN_POSES_DEV[safeIndex];
}

export const HANGRY_HORDE11_COURSE_METADATA = {
  courseId: HANGRY_HORDE11_COURSE_ID,
  titleKo: HANGRY_HORDE11_COURSE_TITLE_KO,
  recipeIds: HANGRY_HORDE11_RECIPE_IDS,
  initialOrderRecipeIds: HANGRY_HORDE11_INITIAL_ORDER_RECIPE_IDS,
  recipeCandidates: HANGRY_HORDE11_RECIPE_CANDIDATES,
  recipeStatus: HANGRY_HORDE11_RECIPE_STATUS,
  recipeCatalogStatus: HANGRY_HORDE11_RECIPE_CATALOG_STATUS,
  referenceOnlySoupCombos: HANGRY_HORDE11_REFERENCE_ONLY_SOUP_COMBOS,
  orderStatus: HANGRY_HORDE11_ORDER_STATUS,
  initialOrderCountDev: HANGRY_HORDE11_INITIAL_ORDER_RECIPE_IDS.length,
  crateIngredients: HANGRY_HORDE11_CRATE_INGREDIENTS,
  supportedPrepVegetables: HANGRY_HORDE11_SUPPORTED_PREP_VEGETABLES,
  prepStationId: HANGRY_HORDE11_PREP_STATION_ANCHOR_DEV.stationId,
  prepStation: HANGRY_HORDE11_PREP_STATION_PLACEMENT_DEV,
  prepStationMount: HANGRY_HORDE11_PREP_STATION_MOUNT_DEV,
  prepStationMountClass: HANGRY_HORDE11_PREP_STATION_MOUNT_CLASS,
  prepStationMountStatus: HANGRY_HORDE11_PREP_STATION_MOUNT_STATUS,
  prepInteractionContract: HANGRY_HORDE11_PREP_STATION_MOUNT_DEV.interactionContract,
  soupPolicyPatchDev: HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV,
  soupRuntimeRecipesDev: HANGRY_HORDE11_RECIPE_CANDIDATES,
  potStationIds: [HANGRY_HORDE11_STATION_IDS.soupHob1, HANGRY_HORDE11_STATION_IDS.soupHob2],
  timer: HANGRY_HORDE11_TIMER_POLICY_DEV,
  washing: HANGRY_HORDE11_WASHING_POLICY_DEV,
  initialContainerIds: HANGRY_HORDE11_INITIAL_CONTAINER_IDS,
  initialPotCount: HANGRY_HORDE11_INITIAL_POT_COUNT,
  initialPlateCount: HANGRY_HORDE11_INITIAL_PLATE_COUNT,
  visibleBowlStackCountDev: HANGRY_HORDE11_VISIBLE_BOWL_STACK_COUNT_DEV,
  stations: HANGRY_HORDE11_STATIONS,
  stationSpecsDev: HANGRY_HORDE11_STATION_SPECS_DEV,
  stationModelTargetXZDev: HANGRY_HORDE11_STATION_MODEL_TARGET_XZ_DEV,
  stationCollidersDev: HANGRY_HORDE11_STATION_COLLIDERS_DEV,
  southTableDev: HANGRY_HORDE11_SOUTH_TABLE_DEV,
  southTableColliderDev: HANGRY_HORDE11_SOUTH_TABLE_COLLIDER_DEV,
  collidersDev: HANGRY_HORDE11_COLLIDERS_DEV,
  doubleSpanModelsDev: HANGRY_HORDE11_DOUBLE_SPAN_MODELS_DEV,
  floorRectsDev: HANGRY_HORDE11_FLOOR_RECTS_DEV,
  walkableRectsDev: HANGRY_HORDE11_WALKABLE_RECTS_DEV,
  movementBoundsDev: HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: HANGRY_HORDE11_THROW_BOUNDS_DEV,
  viewBoundsDev: HANGRY_HORDE11_VIEW_BOUNDS_DEV,
  spawnPosesDev: HANGRY_HORDE11_SPAWN_POSES_DEV,
  inferredStationsStatus: HANGRY_HORDE11_INFERRED_STATIONS_STATUS,
  trashStatus: HANGRY_HORDE11_INFERRED_STATIONS_STATUS.trash,
  presetFragmentDev: HANGRY_HORDE11_COURSE_PRESET_FRAGMENT_DEV,
  source: HANGRY_HORDE11_SOURCE_METADATA
} as const;
