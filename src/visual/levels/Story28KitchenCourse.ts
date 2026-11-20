/** Pure authored DEV course data for Story 2-8 (orbit pizza kitchen), consuming shared layout
 *  constants from `Story28KitchenLayout.ts` and 03_공전피자_레퍼런스.png. Deliberately omits
 *  speculative rotation syncing or disc-edge behavior until final observation arrives; central wiring
 *  is handled separately by Opus.
 */

import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY28_COURSE_ID,
  STORY28_EXTINGUISHER_STAND_ID,
  STORY28_GRID_STEP_DEV,
  STORY28_MOVEMENT_BOUNDS_DEV,
  STORY28_PLATE_RETURN_ID,
  STORY28_RECIPE_IDS,
  STORY28_SERVING_XZ_DEV,
  STORY28_STATION_MODEL_TARGET_XZ_DEV,
  STORY28_VIEW_BOUNDS_DEV,
  STORY28_CENTRAL_DISK_DEV,
  STORY28_DISK_PIVOT_DEV,
  STORY28_DISK_RADIUS_DEV,
  STORY28_CRATES_XZ_DEV,
  STORY28_OUTER_RING_DEV,
  STORY28_PLATE_RETURN_XZ_DEV,
  STORY28_EXTINGUISHER_XZ_DEV,
  STORY28_SPAWN_POSES_DEV,
  type Story28Zone
} from './Story28KitchenLayout';

export {
  STORY28_COURSE_ID,
  STORY28_EXTINGUISHER_STAND_ID,
  STORY28_GRID_STEP_DEV,
  STORY28_MOVEMENT_BOUNDS_DEV,
  STORY28_PLATE_RETURN_ID,
  STORY28_RECIPE_IDS,
  STORY28_SERVING_XZ_DEV,
  STORY28_STATION_MODEL_TARGET_XZ_DEV,
  STORY28_VIEW_BOUNDS_DEV,
  STORY28_CENTRAL_DISK_DEV,
  STORY28_DISK_PIVOT_DEV,
  STORY28_DISK_RADIUS_DEV,
  STORY28_CRATES_XZ_DEV,
  STORY28_OUTER_RING_DEV,
  STORY28_PLATE_RETURN_XZ_DEV,
  STORY28_EXTINGUISHER_XZ_DEV,
  STORY28_SPAWN_POSES_DEV,
  type Story28Zone
};

export const STORY28_COURSE_TITLE_KO = '스토리 2-8 · 공전 피자 주방';
export const STORY28_CRATE_INGREDIENTS = ['dough', 'tomato', 'cheese'] as const;
export const STORY28_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [
  STORY28_EXTINGUISHER_XZ_DEV.x,
  STORY28_EXTINGUISHER_XZ_DEV.z
];
export const STORY28_REQUIRES_WASH_ON_RETURN = false;
export const STORY28_WASH_DURATION_TICKS_DEV = 2;
export const STORY28_RETURN_DELAY_TICKS_DEV = 4;
export const STORY28_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY28_INITIAL_PLATE_COUNT = 4;

const HALF_TILE = STORY28_GRID_STEP_DEV * 0.5;
const DOUBLE_HALF_TILE = STORY28_GRID_STEP_DEV;

export const STORY28_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<Record<string, readonly [number, number]>> = {
  s28_serving: [DOUBLE_HALF_TILE, HALF_TILE]
};

export const STORY28_COURSE_METADATA = {
  courseId: STORY28_COURSE_ID,
  titleKo: STORY28_COURSE_TITLE_KO,
  recipeIds: STORY28_RECIPE_IDS,
  crateIngredients: STORY28_CRATE_INGREDIENTS,
  plateReturnId: STORY28_PLATE_RETURN_ID,
  extinguisherStandId: STORY28_EXTINGUISHER_STAND_ID,
  extinguisherStandWorldXZ: STORY28_EXTINGUISHER_STAND_XZ_DEV,
  extinguisherStandWorldPose: {
    x: STORY28_EXTINGUISHER_STAND_XZ_DEV[0],
    y: 0,
    z: STORY28_EXTINGUISHER_STAND_XZ_DEV[1],
    workY: 0.8
  },
  requiresWashOnReturn: STORY28_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY28_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY28_RETURN_DELAY_TICKS_DEV,
  roundDurationSecondsDev: STORY28_ROUND_DURATION_SECONDS_DEV,
  initialPlateCount: STORY28_INITIAL_PLATE_COUNT,
  movementBounds: STORY28_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY28_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY28_STATION_MODEL_TARGET_XZ_DEV,
  centralDiskDev: STORY28_CENTRAL_DISK_DEV,
  diskPivotDev: STORY28_DISK_PIVOT_DEV,
  diskRadiusDev: STORY28_DISK_RADIUS_DEV,
  outerRingDev: STORY28_OUTER_RING_DEV,
  spawnNote:
    'Indices 0,1 match opposite outer-wall starts (SERVING / EXTINGUISHER); index 2 is a 3-player start on the inner orbit. Rotation and disc-edge collision will be wired centrally.'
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

/** Fixed world-space stations for the orbit pizza kitchen. */
export const STORY28_STATIONS: readonly Kitchen34StationPlacement[] = [
  // Outer ring: serving hatch (east wall).
  createStation('s28_serving', '배식대', 'serving_station', 'serving', STORY28_SERVING_XZ_DEV.x, STORY28_SERVING_XZ_DEV.z, 0),

  // Outer ring: extinguisher stand (west wall).
  createStation(
    STORY28_EXTINGUISHER_STAND_ID,
    '소화기 거치대',
    'counter',
    'counter',
    STORY28_EXTINGUISHER_XZ_DEV.x,
    STORY28_EXTINGUISHER_XZ_DEV.z,
    0
  ),

  // Inner orbit: dough crate (north), tomato crate (south-west), cheese crate (south-east).
  createStation('s28_crate_dough_1', '도우 상자', 'ingredient_crate', 'crate', STORY28_CRATES_XZ_DEV[0].x, STORY28_CRATES_XZ_DEV[0].z, 0, {
    defaultCrateIngredientId: 'dough'
  }),
  createStation('s28_crate_tomato', '토마토 상자', 'ingredient_crate', 'crate', STORY28_CRATES_XZ_DEV[1].x, STORY28_CRATES_XZ_DEV[1].z, 0, {
    defaultCrateIngredientId: 'tomato'
  }),
  createStation('s28_crate_cheese', '치즈 상자', 'ingredient_crate', 'crate', STORY28_CRATES_XZ_DEV[2].x, STORY28_CRATES_XZ_DEV[2].z, 0, {
    defaultCrateIngredientId: 'cheese'
  }),

  // Inner orbit: empty dough cells (no ingredient) — rotation placeholders.
  createStation('s28_plate_dough_1', '도우 작업대 1', 'counter', 'counter', STORY28_CRATES_XZ_DEV[4].x, STORY28_CRATES_XZ_DEV[4].z),
  createStation('s28_plate_dough_2', '도우 작업대 2', 'counter', 'counter', STORY28_CRATES_XZ_DEV[3].x, STORY28_CRATES_XZ_DEV[3].z),

  // Central disc: pivot fixture for rotation.
  createStation('s28_pizza_disc', '회전 원반', 'disc', 'disc', 0, 0),

  // Plate return station.
  createStation(STORY28_PLATE_RETURN_ID, '더러운 접시 반환대', 'return_station', 'return', STORY28_PLATE_RETURN_XZ_DEV.x, STORY28_PLATE_RETURN_XZ_DEV.z, 0)
];

/** Collider boxes for the orbit pizza kitchen. */
export const STORY28_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY28_STATIONS.map((station) => {
  const span = STORY28_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
  const halfX = span ? span[0] : HALF_TILE;
  const halfZ = span ? span[1] : HALF_TILE;
  return {
    id: station.stationId,
    minX: Number((station.position[0] - halfX).toFixed(4)),
    maxX: Number((station.position[0] + halfX).toFixed(4)),
    minZ: Number((station.position[2] - halfZ).toFixed(4)),
    maxZ: Number((station.position[2] + halfZ).toFixed(4))
  };
});
