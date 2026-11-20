/**
 * Pure course data for Story 3-1 ("스토리 3-1 · 성 내부 피자 주방"), reflecting confirmed service
 * observations (`08_serving.png` red curtain `serving_station`, `09_dirty_plate_return.png` purple pad
 * `return_station`, `10_washing.png` lower sink washing) and `05/06/07` horizontal moving 3-board
 * bank (`s31_board_1..3`). Keeps lower red glass bottle/device isolated as DEV extinguisher slot
 * metadata (`original function unconfirmed`) and relies on Claude central wiring for slide motion.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  SERVICE_PAD_PENDING_DEV,
  STORY31_BOARD_SLIDE_DEV,
  STORY31_COURSE_ID,
  STORY31_EXTINGUISHER_STAND_ID,
  STORY31_GRID_STEP_DEV,
  STORY31_MAIN_FLOOR_DEV,
  STORY31_MOVEMENT_BOUNDS_DEV,
  STORY31_PLATE_RETURN_ID,
  STORY31_PLATE_RETURN_SPOT_DEV,
  STORY31_RECIPE_IDS,
  STORY31_SERVICE_FLOOR_DEV,
  STORY31_SERVING_PROVISIONAL_DEV,
  STORY31_SERVING_SPOT_DEV,
  STORY31_SERVING_STATION_ID,
  STORY31_STAIRS_DEV,
  STORY31_STATION_MODEL_TARGET_XZ_DEV,
  STORY31_VIEW_BOUNDS_DEV,
  type Story31SurfaceId
} from './Story31KitchenLayout';

export {
  SERVICE_PAD_PENDING_DEV,
  STORY31_BOARD_SLIDE_DEV,
  STORY31_COURSE_ID,
  STORY31_EXTINGUISHER_STAND_ID,
  STORY31_GRID_STEP_DEV,
  STORY31_MAIN_FLOOR_DEV,
  STORY31_MOVEMENT_BOUNDS_DEV,
  STORY31_PLATE_RETURN_ID,
  STORY31_PLATE_RETURN_SPOT_DEV,
  STORY31_RECIPE_IDS,
  STORY31_SERVICE_FLOOR_DEV,
  STORY31_SERVING_PROVISIONAL_DEV,
  STORY31_SERVING_SPOT_DEV,
  STORY31_SERVING_STATION_ID,
  STORY31_STAIRS_DEV,
  STORY31_STATION_MODEL_TARGET_XZ_DEV,
  STORY31_VIEW_BOUNDS_DEV,
  type Story31SurfaceId
};

export const STORY31_COURSE_TITLE_KO = '스토리 3-1 · 성 내부 피자 주방';
export const STORY31_CRATE_INGREDIENTS = ['tomato', 'cheese', 'pizza_dough'] as const;
export const STORY31_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [-3.15, 3.85];
export const STORY31_EXTINGUISHER_STAND_WORLD_POSE_DEV = {
  x: STORY31_EXTINGUISHER_STAND_XZ_DEV[0],
  y: STORY31_MAIN_FLOOR_DEV.y,
  z: STORY31_EXTINGUISHER_STAND_XZ_DEV[1],
  workY: STORY31_MAIN_FLOOR_DEV.y + 0.8
} as const;
export const STORY31_EXT_SLOT_DEV = {
  stationId: STORY31_EXTINGUISHER_STAND_ID,
  worldXZ: STORY31_EXTINGUISHER_STAND_XZ_DEV,
  worldPose: STORY31_EXTINGUISHER_STAND_WORLD_POSE_DEV,
  status: 'unconfirmed_red_prop',
  note: 'DEV fire-extinguisher placement, original function unconfirmed'
} as const;
export const STORY31_REQUIRES_WASH_ON_RETURN = true;
export const STORY31_WASH_DURATION_TICKS_DEV = 2;
export const STORY31_RETURN_DELAY_TICKS_DEV = 4;
export const STORY31_ROUND_DURATION_SECONDS_DEV = 210;

export const STORY31_MOVING_STATION_IDS: readonly string[] = [
  's31_board_1',
  's31_board_2',
  's31_board_3'
];
const MOVING_STATION_ID_SET = new Set<string>(STORY31_MOVING_STATION_IDS);

const HALF_TILE = STORY31_GRID_STEP_DEV * 0.5;
const DOUBLE_HALF_TILE = STORY31_GRID_STEP_DEV;

export const STORY31_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  s31_sink: [DOUBLE_HALF_TILE, HALF_TILE],
  [STORY31_SERVING_STATION_ID]: [HALF_TILE, DOUBLE_HALF_TILE]
};

export const STORY31_DOUBLE_SPAN_MODELS_DEV = {
  s31_sink: { spanX: STORY31_GRID_STEP_DEV * 2, spanZ: STORY31_GRID_STEP_DEV, rotationY: Math.PI },
  s31_serving: {
    spanX: STORY31_GRID_STEP_DEV,
    spanZ: STORY31_GRID_STEP_DEV * 2,
    rotationY: STORY31_SERVING_SPOT_DEV.rotationY
  }
} as const;

export const STORY31_COURSE_METADATA = {
  courseId: STORY31_COURSE_ID,
  titleKo: STORY31_COURSE_TITLE_KO,
  recipeIds: STORY31_RECIPE_IDS,
  crateIngredients: STORY31_CRATE_INGREDIENTS,
  plateReturnId: STORY31_PLATE_RETURN_ID,
  plateReturnStatus: 'confirmed_purple_pad_dirty_return',
  plateReturnSpotDev: STORY31_PLATE_RETURN_SPOT_DEV,
  servingStationId: STORY31_SERVING_STATION_ID,
  servingStatus: 'confirmed_red_curtain_serving_hatch',
  servingSpotDev: STORY31_SERVING_SPOT_DEV,
  extinguisherStandId: STORY31_EXTINGUISHER_STAND_ID,
  extinguisherStandWorldXZ: STORY31_EXTINGUISHER_STAND_XZ_DEV,
  extinguisherStandWorldPose: STORY31_EXTINGUISHER_STAND_WORLD_POSE_DEV,
  extSlotDev: STORY31_EXT_SLOT_DEV,
  requiresWashOnReturn: STORY31_REQUIRES_WASH_ON_RETURN,
  sinkWashStatus: 'confirmed_sink_wash_dev_timings',
  washDurationTicksDev: STORY31_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY31_RETURN_DELAY_TICKS_DEV,
  roundDurationSecondsDev: STORY31_ROUND_DURATION_SECONDS_DEV,
  confirmedPlateCount: 3,
  confirmedOvenCount: 2,
  mainFloor: STORY31_MAIN_FLOOR_DEV,
  serviceFloor: STORY31_SERVICE_FLOOR_DEV,
  stairs: STORY31_STAIRS_DEV,
  boardSlideDev: STORY31_BOARD_SLIDE_DEV,
  movingStationIds: STORY31_MOVING_STATION_IDS,
  movementBounds: STORY31_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY31_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY31_STATION_MODEL_TARGET_XZ_DEV,
  doubleSpanModelsDev: STORY31_DOUBLE_SPAN_MODELS_DEV
} as const;

interface StationEntry {
  readonly surface: Story31SurfaceId;
  readonly placement: Kitchen34StationPlacement;
}

function entry(
  surface: Story31SurfaceId,
  stationId: string,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  x: number,
  z: number,
  rotationY = 0,
  options?: {
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
    readonly defaultCrateIngredientId?: string;
  }
): StationEntry {
  const floorY = surface === 'service' ? STORY31_SERVICE_FLOOR_DEV.y : STORY31_MAIN_FLOOR_DEV.y;
  const localWorkY =
    simKind === 'oven'
      ? 0.82
      : simKind === 'hob'
        ? 0.864
        : simKind === 'serving_station'
          ? 0.869
          : simKind === 'counter'
            ? 0.8
            : 0.84;
  const position: Vec3Tuple = [x, floorY, z];
  const workPoint: Vec3Tuple = [x, Number((floorY + localWorkY).toFixed(4)), z];
  return {
    surface,
    placement: {
      stationId,
      labelKo,
      simKind,
      equipmentKey,
      position,
      workPoint,
      rotationY,
      ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {}),
      ...(options?.defaultCrateIngredientId
        ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
        : {})
    }
  };
}

const STORY31_STATION_ENTRIES: readonly StationEntry[] = [
  // Main floor top-left bar (`y = 0, z = 0.35`, facing south `+Z`: NW corner + plate 1 + tomato crate + plate 2 + divider corner)
  entry('main', 's31_main_nw_corner', '좌상단 코너 작업대', 'counter', 'counter', -5.25, 0.35, 0),
  entry('main', 's31_plate_1', '접시 작업대 1', 'counter', 'counter', -4.55, 0.35, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  entry('main', 's31_crate_tomato', '토마토 상자', 'ingredient_crate', 'crate', -3.85, 0.35, 0, {
    defaultCrateIngredientId: 'tomato'
  }),
  entry('main', 's31_plate_2', '접시 작업대 2', 'counter', 'counter', -3.15, 0.35, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  entry('main', 's31_left_top_corner', '도마 분기 작업대', 'counter', 'counter', -2.45, 0.35, 0),
  // Fixed worktop under the corner: the left end of the L stays when the boards slide away (07).
  entry('main', 's31_left_divider_top', '도마 분기 하단 작업대', 'counter', 'counter', -2.45, 1.05, -Math.PI / 2),

  // Moving 3-chopping-board vertical divider (`y = 0`, home `x = -2.45`, `z = 1.75, 2.45, 3.15` (Astra 07 final DEV); corner worktops stay fixed)
  entry(
    'main',
    's31_board_1',
    '도마 1 (C 썰기)',
    'chopping_board',
    'chopping_board',
    STORY31_BOARD_SLIDE_DEV.initialX,
    1.75,
    -Math.PI / 2
  ),
  entry(
    'main',
    's31_board_2',
    '도마 2 (C 썰기)',
    'chopping_board',
    'chopping_board',
    STORY31_BOARD_SLIDE_DEV.initialX,
    2.45,
    -Math.PI / 2
  ),
  entry(
    'main',
    's31_board_3',
    '도마 3 (C 썰기)',
    'chopping_board',
    'chopping_board',
    STORY31_BOARD_SLIDE_DEV.initialX,
    3.15,
    -Math.PI / 2
  ),

  // Main floor top-right bar east of stairs (`y = 0, z = 1.05`, Astra 07 final DEV: one row south of the
  // left bar; no passage behind it): 2 ovens + counter bank + NE cheese crate, facing south `+Z`.
  entry('main', 's31_oven_1', '오븐 1 (굽기)', 'oven', 'oven', 0.35, 1.05, 0),
  entry('main', 's31_oven_2', '오븐 2 (굽기)', 'oven', 'oven', 1.05, 1.05, 0),
  entry('main', 's31_main_north_1', '우상단 작업대 1', 'counter', 'counter', 1.75, 1.05, 0),
  entry('main', 's31_main_north_2', '우상단 작업대 2', 'counter', 'counter', 2.45, 1.05, 0),
  entry('main', 's31_main_north_3', '우상단 작업대 3', 'counter', 'counter', 3.15, 1.05, 0),
  entry('main', 's31_main_north_4', '우상단 작업대 4', 'counter', 'counter', 3.85, 1.05, 0),
  entry('main', 's31_main_north_5', '우상단 작업대 5', 'counter', 'counter', 4.55, 1.05, 0),
  entry('main', 's31_crate_cheese', '치즈 상자', 'ingredient_crate', 'crate', 5.25, 1.05, 0, {
    defaultCrateIngredientId: 'cheese'
  }),

  // Main floor bottom bank (`y = 0, z = 3.85`, facing north `-Z`: plate 3 + DEV ext slot + counters + 2-tile sink + counters + SE dough crate)
  entry('main', 's31_main_sw_corner', '좌하단 코너 작업대', 'counter', 'counter', -5.25, 3.85, Math.PI),
  entry('main', 's31_main_bot_1', '하단 작업대 1', 'counter', 'counter', -4.55, 3.85, Math.PI),
  entry('main', 's31_plate_3', '접시 작업대 3', 'counter', 'counter', -3.85, 3.85, Math.PI, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  entry(
    'main',
    STORY31_EXTINGUISHER_STAND_ID,
    '하단 거치대 (소화기 DEV · 기능 미확인)',
    'counter',
    'counter',
    STORY31_EXTINGUISHER_STAND_XZ_DEV[0],
    STORY31_EXTINGUISHER_STAND_XZ_DEV[1],
    Math.PI
  ),
  entry('main', 's31_main_bot_2', '하단 작업대 2', 'counter', 'counter', -2.45, 3.85, Math.PI),
  entry('main', 's31_main_bot_3', '하단 작업대 3', 'counter', 'counter', -1.75, 3.85, Math.PI),
  entry('main', 's31_main_bot_4', '하단 작업대 4', 'counter', 'counter', -1.05, 3.85, Math.PI),
  entry('main', 's31_sink', '싱크대·건조대 (C 설거지)', 'sink', 'sink', 0, 3.85, Math.PI),
  entry('main', 's31_main_bot_5', '하단 작업대 5', 'counter', 'counter', 1.05, 3.85, Math.PI),
  entry('main', 's31_main_bot_6', '하단 작업대 6', 'counter', 'counter', 1.75, 3.85, Math.PI),
  entry('main', 's31_main_bot_7', '하단 작업대 7', 'counter', 'counter', 2.45, 3.85, Math.PI),
  entry('main', 's31_main_bot_8', '하단 작업대 8', 'counter', 'counter', 3.15, 3.85, Math.PI),
  entry('main', 's31_main_bot_9', '하단 작업대 9', 'counter', 'counter', 3.85, 3.85, Math.PI),
  entry('main', 's31_main_bot_10', '하단 작업대 10', 'counter', 'counter', 4.55, 3.85, Math.PI),
  entry('main', 's31_crate_dough', '피자 도우 상자', 'ingredient_crate', 'crate', 5.25, 3.85, Math.PI, {
    defaultCrateIngredientId: 'pizza_dough'
  }),

  // Upper-left elevated service bay (`y = 0.7`: trash bin + confirmed dirty plate return pad + red curtain serving hatch)
  entry('service', 's31_service_north_1', '서비스 상단 작업대 1', 'counter', 'counter', -4.55, -3.85, 0),
  entry('service', 's31_service_north_2', '서비스 상단 작업대 2', 'counter', 'counter', -3.85, -3.85, 0),
  entry('service', 's31_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', -3.15, -3.85, 0),
  entry('service', 's31_service_south_1', '서비스 하단 작업대 1', 'counter', 'counter', -4.55, -1.75, Math.PI),
  entry('service', 's31_service_south_2', '서비스 하단 작업대 2', 'counter', 'counter', -3.85, -1.75, Math.PI),
  entry('service', 's31_service_south_3', '서비스 하단 작업대 3', 'counter', 'counter', -3.15, -1.75, Math.PI),
  entry(
    STORY31_PLATE_RETURN_SPOT_DEV.surface,
    STORY31_PLATE_RETURN_SPOT_DEV.id,
    '더러운 접시 반환대 (보라 패드)',
    'return_station',
    'return',
    STORY31_PLATE_RETURN_SPOT_DEV.x,
    STORY31_PLATE_RETURN_SPOT_DEV.z,
    Math.PI
  ),
  entry(
    STORY31_SERVING_SPOT_DEV.surface,
    STORY31_SERVING_SPOT_DEV.id,
    '배식대 (붉은 커튼)',
    'serving_station',
    'serving',
    STORY31_SERVING_SPOT_DEV.x,
    STORY31_SERVING_SPOT_DEV.z,
    STORY31_SERVING_SPOT_DEV.rotationY
  )
];

/** Initial full station list in world coordinates (fixed stations plus moving boards at home `x = -2.45`). */
export const STORY31_STATIONS: readonly Kitchen34StationPlacement[] = STORY31_STATION_ENTRIES.map(
  (item) => item.placement
);

/** Fixed world-space stations (excludes only `s31_board_1..3`; includes `s31_left_top_corner` and service stations). */
export const STORY31_FIXED_STATIONS: readonly Kitchen34StationPlacement[] = STORY31_STATION_ENTRIES.filter(
  (item) => !MOVING_STATION_ID_SET.has(item.placement.stationId)
).map((item) => item.placement);

/** Moving 3-board bank stations at their initial home world coordinates (`x = -2.45, z = 1.05 / 1.75 / 2.45`). */
export const STORY31_MOVING_STATIONS_HOME: readonly Kitchen34StationPlacement[] =
  STORY31_STATION_ENTRIES.filter((item) => MOVING_STATION_ID_SET.has(item.placement.stationId)).map(
    (item) => item.placement
  );

export const STORY31_MAIN_SURFACE_STATION_IDS: readonly string[] = STORY31_STATION_ENTRIES.filter(
  (item) => item.surface === 'main'
).map((item) => item.placement.stationId);

export const STORY31_SERVICE_SURFACE_STATION_IDS: readonly string[] = STORY31_STATION_ENTRIES.filter(
  (item) => item.surface === 'service'
).map((item) => item.placement.stationId);

export const STORY31_STATION_SURFACE_BY_ID: Readonly<Record<string, Story31SurfaceId>> = Object.fromEntries(
  STORY31_STATION_ENTRIES.map((item) => [item.placement.stationId, item.surface])
);

function toCollisionBox(station: Kitchen34StationPlacement): StaticBoxXZ {
  const span = STORY31_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
  const halfX = span ? span[0] : HALF_TILE;
  const halfZ = span ? span[1] : HALF_TILE;
  return {
    id: station.stationId,
    minX: Number((station.position[0] - halfX).toFixed(4)),
    maxX: Number((station.position[0] + halfX).toFixed(4)),
    minZ: Number((station.position[2] - halfZ).toFixed(4)),
    maxZ: Number((station.position[2] + halfZ).toFixed(4))
  };
}

/** Initial full collider boxes matching `STORY31_STATIONS` (includes `s31_plate_return`, `s31_serving`, and home boards). */
export const STORY31_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY31_STATIONS.map(toCollisionBox);

/** Fixed station collider boxes matching `STORY31_FIXED_STATIONS` (excludes `s31_board_1..3`). */
export const STORY31_FIXED_COLLISION_BOXES: readonly StaticBoxXZ[] =
  STORY31_FIXED_STATIONS.map(toCollisionBox);

/** Home world-space collider boxes for `s31_board_1..3` (`x = -2.45, z = 1.05 / 1.75 / 2.45`); shift along X by delta. */
export const STORY31_MOVING_COLLISION_BOXES_HOME: readonly StaticBoxXZ[] =
  STORY31_MOVING_STATIONS_HOME.map(toCollisionBox);

/** @deprecated Both `s31_plate_return` and `s31_serving` are now confirmed inside `STORY31_COLLISION_BOXES`. */
export const STORY31_UNCONFIRMED_SERVICE_COLLIDERS_DEV: readonly StaticBoxXZ[] = [];

export interface Story31SpawnPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/**
 * Authored `_DEV` spawn poses (`0..3`):
 * - `0, 1`: open left and right main kitchen bays (`02_ready_full_layout.png` mouse chefs, `y = 0`).
 * - `2, 3`: additional 3-4 player `_DEV` positions (`main` center-right `y = 0`, `service` bay `y = 0.7`).
 */
export const STORY31_SPAWN_POSES_DEV: readonly Story31SpawnPose[] = [
  { x: -4.2, y: STORY31_MAIN_FLOOR_DEV.y, z: 2.1, yaw: 0 },
  { x: 3.5, y: STORY31_MAIN_FLOOR_DEV.y, z: 2.1, yaw: 0 },
  { x: 0.7, y: STORY31_MAIN_FLOOR_DEV.y, z: 2.1, yaw: 0 },
  { x: -2.45, y: STORY31_SERVICE_FLOOR_DEV.y, z: -2.8, yaw: 0 }
];

export function getStory31SpawnForIndex(index: number): Story31SpawnPose {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const pose = STORY31_SPAWN_POSES_DEV[safeIndex % STORY31_SPAWN_POSES_DEV.length];
  return { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw };
}

/** Resolves `chef_1`..`chef_N` actor IDs to `getStory31SpawnForIndex(0..N-1)`. */
export function getStory31CourseSpawnPose(actorId: string): Story31SpawnPose {
  const match = /(\d+)$/.exec(actorId);
  const slotIndex = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory31SpawnForIndex(slotIndex);
}
