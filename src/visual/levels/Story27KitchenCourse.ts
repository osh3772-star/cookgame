/** Pure authored DEV course data for Story 2-7 (cellar/underground storage kitchen), consuming shared layout
 *  constants from `Story27KitchenLayout.ts` and 02_지하저장고_레퍼런스.png. Deliberately omits speculative
 *  walkability or dynamic mechanics until final camera/blind-pit observation arrives; central wiring is
 *  handled separately by Opus.
 */

import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY27_COURSE_ID,
  STORY27_EXTINGUISHER_STAND_ID,
  STORY27_GRID_STEP_DEV,
  STORY27_MOVEMENT_BOUNDS_DEV,
  STORY27_PLATE_RETURN_ID,
  STORY27_RECIPE_IDS,
  STORY27_SERVING_XZ_DEV,
  STORY27_SINK_POS_DEV,
  STORY27_STATION_MODEL_TARGET_XZ_DEV,
  STORY27_VIEW_BOUNDS_DEV,
  STORY27_CELLAR_FLOOR_DEV,
  STORY27_CELLAR_CEILING_DEV,
  STORY27_EXTINGUISHER_XZ_DEV,
  STORY27_PLATE_RETURN_XZ_DEV,
  STORY27_CRATES_XZ_DEV,
  STORY27_STAIRS_DEV,
  STORY27_SPAWN_POSES_DEV,
  type Story27Zone
} from './Story27KitchenLayout';

export {
  STORY27_COURSE_ID,
  STORY27_EXTINGUISHER_STAND_ID,
  STORY27_GRID_STEP_DEV,
  STORY27_MOVEMENT_BOUNDS_DEV,
  STORY27_PLATE_RETURN_ID,
  STORY27_RECIPE_IDS,
  STORY27_SERVING_XZ_DEV,
  STORY27_SINK_POS_DEV,
  STORY27_STATION_MODEL_TARGET_XZ_DEV,
  STORY27_VIEW_BOUNDS_DEV,
  STORY27_CELLAR_FLOOR_DEV,
  STORY27_CELLAR_CEILING_DEV,
  STORY27_EXTINGUISHER_XZ_DEV,
  STORY27_PLATE_RETURN_XZ_DEV,
  STORY27_CRATES_XZ_DEV,
  STORY27_STAIRS_DEV,
  STORY27_SPAWN_POSES_DEV,
  type Story27Zone
};

export const STORY27_COURSE_TITLE_KO = '스토리 2-7 · 지하 저장고 샐러드 주방';
export const STORY27_CRATE_INGREDIENTS = ['lettuce', 'tomato'] as const;
export const STORY27_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [
  STORY27_EXTINGUISHER_XZ_DEV.x,
  STORY27_EXTINGUISHER_XZ_DEV.z
];
export const STORY27_REQUIRES_WASH_ON_RETURN = false;
export const STORY27_WASH_DURATION_TICKS_DEV = 2;
export const STORY27_RETURN_DELAY_TICKS_DEV = 4;
export const STORY27_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY27_INITIAL_PLATE_COUNT = 4;

const HALF_TILE = STORY27_GRID_STEP_DEV * 0.5;
const DOUBLE_HALF_TILE = STORY27_GRID_STEP_DEV;

export const STORY27_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<Record<string, readonly [number, number]>> = {
  s27_sink: [HALF_TILE, DOUBLE_HALF_TILE],
  s27_serving: [DOUBLE_HALF_TILE, HALF_TILE]
};

export const STORY27_COURSE_METADATA = {
  courseId: STORY27_COURSE_ID,
  titleKo: STORY27_COURSE_TITLE_KO,
  recipeIds: STORY27_RECIPE_IDS,
  crateIngredients: STORY27_CRATE_INGREDIENTS,
  plateReturnId: STORY27_PLATE_RETURN_ID,
  extinguisherStandId: STORY27_EXTINGUISHER_STAND_ID,
  extinguisherStandWorldXZ: STORY27_EXTINGUISHER_STAND_XZ_DEV,
  extinguisherStandWorldPose: {
    x: STORY27_EXTINGUISHER_STAND_XZ_DEV[0],
    y: 0,
    z: STORY27_EXTINGUISHER_STAND_XZ_DEV[1],
    workY: 0.8
  },
  requiresWashOnReturn: STORY27_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY27_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY27_RETURN_DELAY_TICKS_DEV,
  roundDurationSecondsDev: STORY27_ROUND_DURATION_SECONDS_DEV,
  initialPlateCount: STORY27_INITIAL_PLATE_COUNT,
  movementBounds: STORY27_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY27_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY27_STATION_MODEL_TARGET_XZ_DEV,
  cellarFloorDev: STORY27_CELLAR_FLOOR_DEV,
  cellarCeilingDev: STORY27_CELLAR_CEILING_DEV,
  stairsDev: STORY27_STAIRS_DEV,
  spawnNote:
    'Indices 0,1 match a 2-player cracked-vault start; index 2 is a 3-player redo on the west wall. Exact retail spawn positions are unmeasured.'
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

/** Fixed world-space stations for the cellar vault (all coordinates `_DEV`). */
export const STORY27_STATIONS: readonly Kitchen34StationPlacement[] = [
  // Cellar stairs down from main floor (west wall, south-to-north).
  createStation('s27_stairs', '지하실 계단', 'stairs', 'stairs', STORY27_STAIRS_DEV.x, STORY27_STAIRS_DEV.z, 0, {
    initialContainer: { containerId: 'stairs', kind: 'stairs' }
  }),

  // West wall: cold-serve sink row (facing east).
  createStation('s27_sink_count', '싱크대·건조대', 'sink', 'sink', STORY27_SINK_POS_DEV.x, STORY27_SINK_POS_DEV.z, 0),
  createStation('s27_vent', '환기 배기구', 'counter', 'counter', STORY27_SINK_POS_DEV.x, STORY27_SINK_POS_DEV.z - 0.7),

  // West wall: two crates + empty shelves above (3-player redo positions).
  createStation('s27_crate_lettuce', '상추 상자', 'ingredient_crate', 'crate', STORY27_CRATES_XZ_DEV[0].x, STORY27_CRATES_XZ_DEV[0].z, 0, {
    defaultCrateIngredientId: 'lettuce'
  }),
  createStation('s27_crate_tomato', '토마토 상자', 'ingredient_crate', 'crate', STORY27_CRATES_XZ_DEV[1].x, STORY27_CRATES_XZ_DEV[1].z, 0, {
    defaultCrateIngredientId: 'tomato'
  }),
  createStation('s27_shelf_1', '선반', 'counter', 'counter', STORY27_CRATES_XZ_DEV[2].x, STORY27_CRATES_XZ_DEV[2].z),
  createStation('s27_shelf_2', '선반', 'counter', 'counter', STORY27_CRATES_XZ_DEV[3].x, STORY27_CRATES_XZ_DEV[3].z),
  createStation('s27_shelf_3', '선반', 'counter', 'counter', STORY27_CRATES_XZ_DEV[4].x, STORY27_CRATES_XZ_DEV[4].z),

  // Center: cold-serve counter bar for refill and plate return.
  createStation('s27_center_counter', '중앙 빈 작업대', 'counter', 'counter', 0, -1.4),

  // East wall: serving row (facing west).
  createStation('s27_serving', '배식대', 'serving_station', 'serving', STORY27_SERVING_XZ_DEV.x, STORY27_SERVING_XZ_DEV.z, 0),
  createStation(STORY27_PLATE_RETURN_ID, '더러운 접시 반환대', 'return_station', 'return', STORY27_PLATE_RETURN_XZ_DEV.x, STORY27_PLATE_RETURN_XZ_DEV.z, 0),
  createStation('s27_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', STORY27_SERVING_XZ_DEV.x + 1.4, STORY27_SERVING_XZ_DEV.z - 0.7)
];

/** Collider boxes for the cellar station set. */
export const STORY27_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY27_STATIONS.map((station) => {
  const span = STORY27_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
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
