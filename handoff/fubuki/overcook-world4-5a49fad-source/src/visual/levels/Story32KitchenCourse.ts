/**
 * Pure fixed world-space course data for Story 3-2 ("스토리 3-2 · 성 내부 포털 버거 주방"),
 * consuming shared island, bridge, and portal geometry from `Story32KitchenLayout.ts` and Astra's
 * `02/04/08/09/10` frames.
 *
 * Strictly reflects confirmed observations:
 * - Three fixed stone islands; all stations are fixed (alternating bridge & portal motion are handled separately by Opus).
 * - Left bank (N->S): `board_1 / crate(lettuce) / board_2 / crate(burger_bun) / board_3`; NO tomato, NO sink.
 * - Center island: 4 north initial plates (`plate_1..4`), 2 west + 2 east pans (`pan_1..4`), south `beef`/`cheese` crates + blank counters.
 * - Right bank (N->S): purple plate return pad (`return_station`, clean return `requiresWash=false`), DEV red prop slot, 2-tile serving hatch (`serving_station`), blank counter, trash bin.
 * - Clean white plates appear directly on the right purple pad (`09`/`10`, no sink), with normal countdown from round start (`4:00` READY -> `3:42` at score `0`).
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY32_CENTER_ISLAND_DEV,
  STORY32_CHASM_GAP_X_DEV,
  STORY32_COURSE_ID,
  STORY32_EXTINGUISHER_STAND_ID,
  STORY32_GRID_STEP_DEV,
  STORY32_ISLANDS_DEV,
  STORY32_LEFT_BRIDGE_DEV,
  STORY32_LEFT_ISLAND_DEV,
  STORY32_MOVEMENT_BOUNDS_DEV,
  STORY32_PLATE_RETURN_ID,
  STORY32_PORTALS_DEV,
  STORY32_RECIPE_IDS,
  STORY32_RIGHT_BRIDGE_DEV,
  STORY32_RIGHT_ISLAND_DEV,
  STORY32_SERVING_STATION_ID,
  STORY32_STATION_MODEL_TARGET_XZ_DEV,
  STORY32_VIEW_BOUNDS_DEV,
  type Story32BridgeId,
  type Story32BridgeRectDev,
  type Story32FloorRectDev,
  type Story32IslandId,
  type Story32PortalId,
  type Story32PortalSpecDev
} from './Story32KitchenLayout';

export {
  STORY32_CENTER_ISLAND_DEV,
  STORY32_CHASM_GAP_X_DEV,
  STORY32_COURSE_ID,
  STORY32_EXTINGUISHER_STAND_ID,
  STORY32_GRID_STEP_DEV,
  STORY32_ISLANDS_DEV,
  STORY32_LEFT_BRIDGE_DEV,
  STORY32_LEFT_ISLAND_DEV,
  STORY32_MOVEMENT_BOUNDS_DEV,
  STORY32_PLATE_RETURN_ID,
  STORY32_PORTALS_DEV,
  STORY32_RECIPE_IDS,
  STORY32_RIGHT_BRIDGE_DEV,
  STORY32_RIGHT_ISLAND_DEV,
  STORY32_SERVING_STATION_ID,
  STORY32_STATION_MODEL_TARGET_XZ_DEV,
  STORY32_VIEW_BOUNDS_DEV,
  type Story32BridgeId,
  type Story32BridgeRectDev,
  type Story32FloorRectDev,
  type Story32IslandId,
  type Story32PortalId,
  type Story32PortalSpecDev
};

export const STORY32_COURSE_TITLE_KO = '스토리 3-2 · 성 내부 포털 버거 주방';
export const STORY32_CRATE_INGREDIENTS = ['burger_bun', 'lettuce', 'beef', 'cheese'] as const;
export const STORY32_REQUIRES_WASH_ON_RETURN = false;
export const STORY32_RETURN_DELAY_TICKS_DEV = 4;
export const STORY32_PLATE_RETURN_MODE = 'clean_return_dev' as const;
export const STORY32_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [6.65, -1.75];
export const STORY32_EXTINGUISHER_STAND_WORLD_POSE_DEV = {
  x: STORY32_EXTINGUISHER_STAND_XZ_DEV[0],
  y: STORY32_RIGHT_ISLAND_DEV.y,
  z: STORY32_EXTINGUISHER_STAND_XZ_DEV[1],
  workY: STORY32_RIGHT_ISLAND_DEV.y + 0.8
} as const;
export const STORY32_EXT_SLOT_DEV = {
  stationId: STORY32_EXTINGUISHER_STAND_ID,
  worldXZ: STORY32_EXTINGUISHER_STAND_XZ_DEV,
  worldPose: STORY32_EXTINGUISHER_STAND_WORLD_POSE_DEV,
  status: 'unconfirmed_red_prop',
  note: 'DEV fire-extinguisher placement, original red object function unconfirmed'
} as const;
export const STORY32_ROUND_DURATION_SECONDS_DEV = 240;

const HALF_TILE = STORY32_GRID_STEP_DEV * 0.5;
const DOUBLE_HALF_TILE = STORY32_GRID_STEP_DEV;

export const STORY32_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY32_SERVING_STATION_ID]: [HALF_TILE, DOUBLE_HALF_TILE]
};

export const STORY32_DOUBLE_SPAN_MODELS_DEV = {
  s32_serving: {
    spanX: STORY32_GRID_STEP_DEV,
    spanZ: STORY32_GRID_STEP_DEV * 2,
    rotationY: -Math.PI / 2
  }
} as const;

export const STORY32_COURSE_METADATA = {
  courseId: STORY32_COURSE_ID,
  titleKo: STORY32_COURSE_TITLE_KO,
  recipeIds: STORY32_RECIPE_IDS,
  crateIngredients: STORY32_CRATE_INGREDIENTS,
  plateReturnId: STORY32_PLATE_RETURN_ID,
  requiresWashOnReturn: STORY32_REQUIRES_WASH_ON_RETURN,
  returnDelayTicksDev: STORY32_RETURN_DELAY_TICKS_DEV,
  plateReturnMode: STORY32_PLATE_RETURN_MODE,
  cleanPlateReturnDev: true,
  requiresWashStatus: 'confirmed_clean_plate_return_no_sink',
  washNote:
    'No sink exists in Story 3-2; clean white return plates appear on the right purple pad (09/10). Configured with requiresWash=false and clean return (DEV 4 ticks) like Story 2-2.',
  servingStationId: STORY32_SERVING_STATION_ID,
  extinguisherStandId: STORY32_EXTINGUISHER_STAND_ID,
  extinguisherStandWorldXZ: STORY32_EXTINGUISHER_STAND_XZ_DEV,
  extinguisherStandWorldPose: STORY32_EXTINGUISHER_STAND_WORLD_POSE_DEV,
  extSlotDev: STORY32_EXT_SLOT_DEV,
  roundDurationSecondsDev: STORY32_ROUND_DURATION_SECONDS_DEV,
  timerStartRule: 'normal_countdown_from_round_start_dev',
  initialPlateCount: 4,
  initialPanCount: 4,
  islands: STORY32_ISLANDS_DEV,
  bridges: {
    left: STORY32_LEFT_BRIDGE_DEV,
    right: STORY32_RIGHT_BRIDGE_DEV
  },
  portals: STORY32_PORTALS_DEV,
  movementBounds: STORY32_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY32_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY32_STATION_MODEL_TARGET_XZ_DEV,
  doubleSpanModelsDev: STORY32_DOUBLE_SPAN_MODELS_DEV
} as const;

interface StationEntry {
  readonly island: Story32IslandId;
  readonly placement: Kitchen34StationPlacement;
}

function entry(
  island: Story32IslandId,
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
  const floorY = STORY32_ISLANDS_DEV[island].y;
  const localWorkY =
    simKind === 'hob'
      ? 0.864
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  const position: Vec3Tuple = [x, floorY, z];
  const workPoint: Vec3Tuple = [x, Number((floorY + localWorkY).toFixed(4)), z];
  return {
    island,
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

const STORY32_STATION_ENTRIES: readonly StationEntry[] = [
  // Left island outer west wall (`x = -6.65`, facing east `+X`, N->S: board / lettuce / board / burger_bun / board)
  entry('left', 's32_board_1', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', -6.65, -1.75, Math.PI / 2),
  entry('left', 's32_crate_lettuce', '양상추 상자', 'ingredient_crate', 'crate', -6.65, -1.05, Math.PI / 2, {
    defaultCrateIngredientId: 'lettuce'
  }),
  entry('left', 's32_board_2', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', -6.65, -0.35, Math.PI / 2),
  entry('left', 's32_crate_bun', '버거 번 상자', 'ingredient_crate', 'crate', -6.65, 0.35, Math.PI / 2, {
    defaultCrateIngredientId: 'burger_bun'
  }),
  entry('left', 's32_board_3', '도마 3 (C 썰기)', 'chopping_board', 'chopping_board', -6.65, 1.05, Math.PI / 2),

  // Center island north bar (`z = -2.45`, facing south `+Z`: corners, blank counters, 4 unique initial plates)
  entry('center', 's32_center_nw_corner', '중앙 좌상단 코너 작업대', 'counter', 'counter', -2.45, -2.45, 0),
  entry('center', 's32_center_north_1', '중앙 상단 작업대 1', 'counter', 'counter', -1.75, -2.45, 0),
  entry('center', 's32_plate_1', '접시 작업대 1', 'counter', 'counter', -1.05, -2.45, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  entry('center', 's32_plate_2', '접시 작업대 2', 'counter', 'counter', -0.35, -2.45, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  entry('center', 's32_plate_3', '접시 작업대 3', 'counter', 'counter', 0.35, -2.45, 0, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  entry('center', 's32_plate_4', '접시 작업대 4', 'counter', 'counter', 1.05, -2.45, 0, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),
  entry('center', 's32_center_north_2', '중앙 상단 작업대 2', 'counter', 'counter', 1.75, -2.45, 0),
  entry('center', 's32_center_ne_corner', '중앙 우상단 코너 작업대', 'counter', 'counter', 2.45, -2.45, 0),

  // Center island west edge (`x = -2.45`, facing east `+X`; `z in [-0.7, 0.7]` open for left bridge)
  entry('center', 's32_center_west_north', '중앙 좌측 상단 작업대', 'counter', 'counter', -2.45, -1.75, Math.PI / 2),
  entry('center', 's32_hob_pan_1', '팬 화구 1 (굽기)', 'hob', 'pan_hob', -2.45, -1.05, Math.PI / 2, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  entry('center', 's32_hob_pan_2', '팬 화구 2 (굽기)', 'hob', 'pan_hob', -2.45, 1.05, Math.PI / 2, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),

  // Center island east edge (`x = 2.45`, facing west `-X`; `z in [-0.7, 0.7]` open for right bridge)
  entry('center', 's32_center_east_north', '중앙 우측 상단 작업대', 'counter', 'counter', 2.45, -1.75, -Math.PI / 2),
  entry('center', 's32_hob_pan_3', '팬 화구 3 (굽기)', 'hob', 'pan_hob', 2.45, -1.05, -Math.PI / 2, {
    initialContainer: { containerId: 'pan_3', kind: 'pan' }
  }),
  entry('center', 's32_hob_pan_4', '팬 화구 4 (굽기)', 'hob', 'pan_hob', 2.45, 1.05, -Math.PI / 2, {
    initialContainer: { containerId: 'pan_4', kind: 'pan' }
  }),

  // Center island south bar (`z = 1.75`, facing north `-Z`: blank counters framing beef and cheese crates)
  entry('center', 's32_center_sw_corner', '중앙 좌하단 코너 작업대', 'counter', 'counter', -2.45, 1.75, Math.PI),
  entry('center', 's32_center_bot_1', '중앙 하단 작업대 1', 'counter', 'counter', -1.75, 1.75, Math.PI),
  entry('center', 's32_crate_beef', '소고기 상자', 'ingredient_crate', 'crate', -1.05, 1.75, Math.PI, {
    defaultCrateIngredientId: 'beef'
  }),
  entry('center', 's32_center_bot_2', '중앙 하단 작업대 2', 'counter', 'counter', -0.35, 1.75, Math.PI),
  entry('center', 's32_center_bot_3', '중앙 하단 작업대 3', 'counter', 'counter', 0.35, 1.75, Math.PI),
  entry('center', 's32_crate_cheese', '치즈 상자', 'ingredient_crate', 'crate', 1.05, 1.75, Math.PI, {
    defaultCrateIngredientId: 'cheese'
  }),
  entry('center', 's32_center_bot_4', '중앙 하단 작업대 4', 'counter', 'counter', 1.75, 1.75, Math.PI),
  entry('center', 's32_center_se_corner', '중앙 우하단 코너 작업대', 'counter', 'counter', 2.45, 1.75, Math.PI),

  // Right island outer east wall (`x = 6.65`, facing west `-X`, N->S: return pad / red prop slot / 2-tile serving hatch / counter / trash)
  entry(
    'right',
    STORY32_PLATE_RETURN_ID,
    '접시 반환대 (보라 패드 · 깨끗한 접시)',
    'return_station',
    'return',
    6.65,
    -2.45,
    -Math.PI / 2
  ),
  entry(
    'right',
    STORY32_EXTINGUISHER_STAND_ID,
    '우측 붉은 물체 슬롯 (소화기 DEV · 기능 미확인)',
    'counter',
    'counter',
    STORY32_EXTINGUISHER_STAND_XZ_DEV[0],
    STORY32_EXTINGUISHER_STAND_XZ_DEV[1],
    -Math.PI / 2
  ),
  entry('right', STORY32_SERVING_STATION_ID, '배식구', 'serving_station', 'serving', 6.65, -0.7, -Math.PI / 2),
  entry('right', 's32_right_counter', '우측 빈 작업대', 'counter', 'counter', 6.65, 0.35, -Math.PI / 2),
  entry('right', 's32_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', 6.65, 1.05, -Math.PI / 2)
];

/** All fixed world-space interactive stations across the three stone islands. */
export const STORY32_STATIONS: readonly Kitchen34StationPlacement[] = STORY32_STATION_ENTRIES.map(
  (item) => item.placement
);

function stationIdsForIsland(island: Story32IslandId): readonly string[] {
  return STORY32_STATION_ENTRIES.filter((item) => item.island === island).map(
    (item) => item.placement.stationId
  );
}

export const STORY32_LEFT_ISLAND_STATION_IDS: readonly string[] = stationIdsForIsland('left');
export const STORY32_CENTER_ISLAND_STATION_IDS: readonly string[] = stationIdsForIsland('center');
export const STORY32_RIGHT_ISLAND_STATION_IDS: readonly string[] = stationIdsForIsland('right');

export const STORY32_ISLAND_STATION_IDS_BY_ISLAND: Readonly<Record<Story32IslandId, readonly string[]>> = {
  left: STORY32_LEFT_ISLAND_STATION_IDS,
  center: STORY32_CENTER_ISLAND_STATION_IDS,
  right: STORY32_RIGHT_ISLAND_STATION_IDS
};

export const STORY32_STATION_ISLAND_BY_ID: Readonly<Record<string, Story32IslandId>> = Object.fromEntries(
  STORY32_STATION_ENTRIES.map((item) => [item.placement.stationId, item.island])
);

/** World-space XZ collision boxes for all fixed island stations (`0.7` grid plus `0.7 x 1.4` on `s32_serving`). */
export const STORY32_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY32_STATIONS.map((station) => {
  const span = STORY32_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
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

export interface Story32SpawnPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/**
 * Authored `_DEV` spawn poses (`indices 0..3`, all on the Center Island):
 * - `0, 1`: Center Island upper-left & lower-right bays (two chefs start on the Center Island in `02_ready_full_layout.png`).
 * - `2, 3`: Additional 3-4 player `_DEV` positions in the remaining open quadrants of the Center Island.
 */
export const STORY32_SPAWN_POSES_DEV: readonly Story32SpawnPose[] = [
  { x: -1.05, y: STORY32_CENTER_ISLAND_DEV.y, z: -0.7, yaw: 0 },
  { x: 1.05, y: STORY32_CENTER_ISLAND_DEV.y, z: 0.7, yaw: Math.PI },
  { x: -1.05, y: STORY32_CENTER_ISLAND_DEV.y, z: 0.7, yaw: 0 },
  { x: 1.05, y: STORY32_CENTER_ISLAND_DEV.y, z: -0.7, yaw: Math.PI }
];

/** Resolves 0-based player slot (`0..3` for 1-4 players) to a Center Island spawn pose. */
export function getStory32SpawnForIndex(index: number): Story32SpawnPose {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const pose = STORY32_SPAWN_POSES_DEV[safeIndex % STORY32_SPAWN_POSES_DEV.length];
  return { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw };
}

/** Resolves `chef_1`..`chef_N` actor IDs to `getStory32SpawnForIndex(0..N-1)`. */
export function getStory32CourseSpawnPose(actorId: string): Story32SpawnPose {
  const match = /(\d+)$/.exec(actorId);
  const slotIndex = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory32SpawnForIndex(slotIndex);
}
