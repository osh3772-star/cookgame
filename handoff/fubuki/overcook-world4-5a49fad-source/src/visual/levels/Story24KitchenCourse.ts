/**
 * Pure authored course data & lookup exports for Story 2-4 ("스토리 2-4 · 광산 부리토 주방"),
 * consuming shared mine ledge and lower bridge layout constants from `Story24KitchenLayout.ts`
 * and Stage 25 reference observations (`000p8s`, `00012s`, `00090s`). Does not import or mutate
 * controller, scene, app, or renderer state; central integration is wired separately by Opus.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  createStory24StationColliderBox,
  isStory24PointOnFloorUnion,
  isStory24PositionWalkable,
  sampleStory24FloorRegion,
  STORY24_BRIDGE_FLOOR_RECT_DEV,
  STORY24_CENTER_CHASM_RECT_DEV,
  STORY24_LEFT_FLOOR_RECT_DEV,
  STORY24_RIGHT_FLOOR_RECT_DEV,
  STORY24_WALK_FOOTPRINT_RADIUS_DEV,
  type Story24FloorRectXZ
} from './Story24FloorGeometry';
import {
  STORY24_BRIDGE_DEV,
  STORY24_COURSE_ID,
  STORY24_EXTINGUISHER_STAND_ID,
  STORY24_GRID_STEP_DEV,
  STORY24_LEFT_LEDGE_DEV,
  STORY24_MOVEMENT_BOUNDS_DEV,
  STORY24_PLATE_RETURN_ID,
  STORY24_RECIPE_IDS,
  STORY24_RIGHT_LEDGE_DEV,
  STORY24_STATION_MODEL_TARGET_XZ_DEV,
  STORY24_VIEW_BOUNDS_DEV,
  type Story24StationZone
} from './Story24KitchenLayout';

export {
  isStory24PointOnFloorUnion,
  isStory24PositionWalkable,
  sampleStory24FloorRegion,
  STORY24_BRIDGE_DEV,
  STORY24_BRIDGE_FLOOR_RECT_DEV,
  STORY24_CENTER_CHASM_RECT_DEV,
  STORY24_COURSE_ID,
  STORY24_EXTINGUISHER_STAND_ID,
  STORY24_GRID_STEP_DEV,
  STORY24_LEFT_FLOOR_RECT_DEV,
  STORY24_LEFT_LEDGE_DEV,
  STORY24_MOVEMENT_BOUNDS_DEV,
  STORY24_PLATE_RETURN_ID,
  STORY24_RECIPE_IDS,
  STORY24_RIGHT_FLOOR_RECT_DEV,
  STORY24_RIGHT_LEDGE_DEV,
  STORY24_STATION_MODEL_TARGET_XZ_DEV,
  STORY24_VIEW_BOUNDS_DEV,
  STORY24_WALK_FOOTPRINT_RADIUS_DEV,
  type Story24FloorRectXZ,
  type Story24StationZone
};

export const STORY24_COURSE_TITLE_KO = '스토리 2-4 · 광산 부리토 주방';
export const STORY24_CRATE_INGREDIENTS = ['mushroom', 'tortilla', 'beef', 'rice'] as const;
export const STORY24_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [4.2, -2.8];
export const STORY24_REQUIRES_WASH_ON_RETURN = true;
export const STORY24_WASH_DURATION_TICKS_DEV = 2;
export const STORY24_RETURN_DELAY_TICKS_DEV = 4;
export const STORY24_ROUND_DURATION_SECONDS_DEV = 240;

const HALF_TILE = STORY24_GRID_STEP_DEV * 0.5;
const DOUBLE_HALF_TILE = STORY24_GRID_STEP_DEV;

export const STORY24_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  s24_serving: [HALF_TILE, DOUBLE_HALF_TILE],
  s24_sink: [HALF_TILE, DOUBLE_HALF_TILE]
};

export const STORY24_COURSE_METADATA = {
  courseId: STORY24_COURSE_ID,
  titleKo: STORY24_COURSE_TITLE_KO,
  recipeIds: STORY24_RECIPE_IDS,
  crateIngredients: STORY24_CRATE_INGREDIENTS,
  plateReturnId: STORY24_PLATE_RETURN_ID,
  extinguisherStandId: STORY24_EXTINGUISHER_STAND_ID,
  extinguisherStandWorldXZ: STORY24_EXTINGUISHER_STAND_XZ_DEV,
  extinguisherStandWorldPose: {
    x: STORY24_EXTINGUISHER_STAND_XZ_DEV[0],
    y: 0,
    z: STORY24_EXTINGUISHER_STAND_XZ_DEV[1],
    workY: 0.8
  },
  requiresWashOnReturn: STORY24_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY24_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY24_RETURN_DELAY_TICKS_DEV,
  roundDurationSecondsDev: STORY24_ROUND_DURATION_SECONDS_DEV,
  initialPlateCount: 4,
  movementBounds: STORY24_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY24_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY24_STATION_MODEL_TARGET_XZ_DEV,
  spawnNote:
    'Indices 0,1 match left-ledge READY two-chef start observation; indices 2,3 on right ledge are authored _DEV placeholders for 3-4 player mode.'
} as const;

type Station = Kitchen34StationPlacement;

function createStation(
  stationId: string,
  labelKo: string,
  simKind: Station['simKind'],
  equipmentKey: Station['equipmentKey'],
  x: number,
  z: number,
  rotationY = 0,
  options?: {
    readonly initialContainer?: Station['initialContainer'];
    readonly defaultCrateIngredientId?: string;
  }
): Station {
  const workY =
    simKind === 'hob'
      ? 0.864
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, workY, z];
  return {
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
  };
}

/** World-space interactive stations for Story 2-4 (all coordinates authored `_DEV`). */
export const STORY24_STATIONS: readonly Kitchen34StationPlacement[] = [
  // Left ledge north row (`z = -2.8`, facing south `+Z`)
  createStation('s24_left_nw_corner', '좌측 상단 코너 작업대', 'counter', 'counter', -4.2, -2.8, 0),
  createStation('s24_hob_pot_1', '냄비 화구 1 (밥 삶기)', 'hob', 'hob', -3.5, -2.8, 0, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  createStation('s24_hob_pot_2', '냄비 화구 2 (밥 삶기)', 'hob', 'hob', -2.8, -2.8, 0, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  createStation('s24_left_north_counter', '상단 빈 작업대', 'counter', 'counter', -2.1, -2.8, 0),
  createStation('s24_left_ne_corner', '좌측 내측 코너 작업대', 'counter', 'counter', -1.4, -2.8, 0),

  // Left ledge outer west bank (`x = -4.2`, facing east `+X`)
  createStation('s24_crate_mushroom', '버섯 상자', 'ingredient_crate', 'crate', -4.2, -2.1, Math.PI / 2, {
    defaultCrateIngredientId: 'mushroom'
  }),
  createStation('s24_crate_tortilla', '토르티야 상자', 'ingredient_crate', 'crate', -4.2, -1.4, Math.PI / 2, {
    defaultCrateIngredientId: 'tortilla'
  }),
  createStation('s24_left_west_counter', '서측 빈 작업대', 'counter', 'counter', -4.2, -0.7, Math.PI / 2),
  createStation('s24_left_plate_1', '접시 작업대 1', 'counter', 'counter', -4.2, 0, Math.PI / 2, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  createStation(STORY24_PLATE_RETURN_ID, '더러운 접시 반환대', 'return_station', 'return', -4.2, 0.7, Math.PI / 2),
  createStation('s24_serving', '배식대', 'serving_station', 'serving', -4.2, 1.75, Math.PI / 2),
  createStation('s24_left_sw_end', '하단 끝 작업대', 'counter', 'counter', -4.2, 2.8, Math.PI / 2),

  // Left ledge inner chasm-side column (`x = -1.4`, facing west `-X`)
  createStation('s24_left_plate_2', '접시 작업대 2', 'counter', 'counter', -1.4, -2.1, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  createStation('s24_left_east_counter', '내측 빈 작업대', 'counter', 'counter', -1.4, -1.4, -Math.PI / 2),
  createStation('s24_left_plate_3', '접시 작업대 3', 'counter', 'counter', -1.4, -0.7, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),

  // Right ledge outer east bank (`x = +4.2`, facing west `-X`)
  createStation(
    STORY24_EXTINGUISHER_STAND_ID,
    '소화기 거치대',
    'counter',
    'counter',
    STORY24_EXTINGUISHER_STAND_XZ_DEV[0],
    STORY24_EXTINGUISHER_STAND_XZ_DEV[1],
    -Math.PI / 2
  ),
  createStation('s24_sink', '싱크대·건조대 (C 설거지)', 'sink', 'sink', 4.2, -1.75, -Math.PI / 2),
  createStation('s24_right_east_counter', '우측 빈 작업대', 'counter', 'counter', 4.2, -0.7, -Math.PI / 2),
  createStation('s24_hob_pan_1', '팬 화구 1 (볶기)', 'hob', 'pan_hob', 4.2, 0, -Math.PI / 2, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  createStation('s24_hob_pan_2', '팬 화구 2 (볶기)', 'hob', 'pan_hob', 4.2, 0.7, -Math.PI / 2, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  createStation('s24_crate_beef', '소고기 상자', 'ingredient_crate', 'crate', 4.2, 1.4, -Math.PI / 2, {
    defaultCrateIngredientId: 'beef'
  }),
  createStation('s24_crate_rice', '쌀 상자', 'ingredient_crate', 'crate', 4.2, 2.1, -Math.PI / 2, {
    defaultCrateIngredientId: 'rice'
  }),
  createStation('s24_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', 4.2, 2.8, -Math.PI / 2),

  // Right ledge inner chasm-side column (`x = +1.4`, facing east `+X`)
  createStation('s24_board_1', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', 1.4, 0.7, Math.PI / 2),
  createStation('s24_board_2', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', 1.4, 1.4, Math.PI / 2),
  createStation('s24_right_plate_4', '접시 작업대 4', 'counter', 'counter', 1.4, 2.1, Math.PI / 2, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  })
];

/** Station collider boxes matching 0.7m single tiles and non-overlapping 1.4m tall serving/sink spans. */
export const STORY24_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY24_STATIONS.map((station) => {
  const span = STORY24_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
  const halfX = span ? span[0] : HALF_TILE;
  const halfZ = span ? span[1] : HALF_TILE;
  return createStory24StationColliderBox(
    station.stationId,
    station.position[0],
    station.position[2],
    halfX,
    halfZ
  );
});

/**
 * Authored `_DEV` spawn poses:
 * - Indices 0, 1 reflect `READY` frame both-left placement (`(-2.8, -0.35)` and `(-2.8, 1.05)`).
 * - Indices 2, 3 place additional co-op chefs on right ledge (`(2.8, -0.35)` and `(2.8, 1.05)`),
 *   strictly authored `_DEV` placeholders (NOT claimed as retail 3-4 player spawn positions).
 */
export const STORY24_SPAWN_POSES_DEV: readonly IslandPlanarPose[] = [
  { x: -2.8, z: -0.35, yaw: 0 },
  { x: -2.8, z: 1.05, yaw: 0 },
  { x: 2.8, z: -0.35, yaw: 0 },
  { x: 2.8, z: 1.05, yaw: 0 }
];

export function getStory24SpawnForIndex(index: number): IslandPlanarPose {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const pose = STORY24_SPAWN_POSES_DEV[safeIndex % STORY24_SPAWN_POSES_DEV.length];
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

/** Resolves `chef_1`..`chef_N` actor IDs to `getStory24SpawnForIndex(0..N-1)`. */
export function getStory24CourseSpawnPose(actorId: string): IslandPlanarPose {
  const match = /(\d+)$/.exec(actorId);
  const slotIndex = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory24SpawnForIndex(slotIndex);
}
