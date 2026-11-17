/**
 * Pure authored static kitchen course data for Story 2-5 ("스토리 2-5 · 광산 교차 부리토 주방"),
 * consuming shared fixed-ledge layout dimensions from `Story25KitchenLayout.ts` and `03_ready_0005.png` /
 * `04_video_0012.png`. Deliberately omits speculative walkability or dynamic center walkway data
 * until final Aside motion observations arrive; central wiring is handled separately by Opus.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY25_COURSE_ID,
  STORY25_EXTINGUISHER_STAND_ID,
  STORY25_GRID_STEP_DEV,
  STORY25_LEFT_LEDGE_DEV,
  STORY25_MOVEMENT_BOUNDS_DEV,
  STORY25_PLATE_RETURN_ID,
  STORY25_RECIPE_IDS,
  STORY25_RIGHT_LEDGE_DEV,
  STORY25_STATION_MODEL_TARGET_XZ_DEV,
  STORY25_VIEW_BOUNDS_DEV,
  type Story25StationZone
} from './Story25KitchenLayout';

export {
  STORY25_COURSE_ID,
  STORY25_EXTINGUISHER_STAND_ID,
  STORY25_GRID_STEP_DEV,
  STORY25_LEFT_LEDGE_DEV,
  STORY25_MOVEMENT_BOUNDS_DEV,
  STORY25_PLATE_RETURN_ID,
  STORY25_RECIPE_IDS,
  STORY25_RIGHT_LEDGE_DEV,
  STORY25_STATION_MODEL_TARGET_XZ_DEV,
  STORY25_VIEW_BOUNDS_DEV,
  type Story25StationZone
};

export const STORY25_COURSE_TITLE_KO = '스토리 2-5 · 광산 교차 부리토 주방';
export const STORY25_CRATE_INGREDIENTS = ['tortilla', 'beef', 'chicken', 'rice'] as const;
export const STORY25_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [-5.25, 1.05];
export const STORY25_REQUIRES_WASH_ON_RETURN = true;
export const STORY25_WASH_DURATION_TICKS_DEV = 2;
export const STORY25_RETURN_DELAY_TICKS_DEV = 4;
export const STORY25_ROUND_DURATION_SECONDS_DEV = 210;

const HALF_TILE = STORY25_GRID_STEP_DEV * 0.5;
const DOUBLE_HALF_TILE = STORY25_GRID_STEP_DEV;

export const STORY25_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  s25_sink: [HALF_TILE, DOUBLE_HALF_TILE],
  s25_serving: [DOUBLE_HALF_TILE, HALF_TILE]
};

export const STORY25_DOUBLE_SPAN_MODELS_DEV = {
  s25_sink: { spanX: STORY25_GRID_STEP_DEV, spanZ: STORY25_GRID_STEP_DEV * 2, rotationY: Math.PI / 2 },
  s25_serving: { spanX: STORY25_GRID_STEP_DEV * 2, spanZ: STORY25_GRID_STEP_DEV, rotationY: 0 }
} as const;

export const STORY25_COURSE_METADATA = {
  courseId: STORY25_COURSE_ID,
  titleKo: STORY25_COURSE_TITLE_KO,
  recipeIds: STORY25_RECIPE_IDS,
  crateIngredients: STORY25_CRATE_INGREDIENTS,
  plateReturnId: STORY25_PLATE_RETURN_ID,
  extinguisherStandId: STORY25_EXTINGUISHER_STAND_ID,
  extinguisherStandWorldXZ: STORY25_EXTINGUISHER_STAND_XZ_DEV,
  extinguisherStandWorldPose: {
    x: STORY25_EXTINGUISHER_STAND_XZ_DEV[0],
    y: 0,
    z: STORY25_EXTINGUISHER_STAND_XZ_DEV[1],
    workY: 0.8
  },
  requiresWashOnReturn: STORY25_REQUIRES_WASH_ON_RETURN,
  washDurationTicksDev: STORY25_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY25_RETURN_DELAY_TICKS_DEV,
  roundDurationSecondsDev: STORY25_ROUND_DURATION_SECONDS_DEV,
  initialPlateCount: 4,
  movementBounds: STORY25_MOVEMENT_BOUNDS_DEV,
  viewBounds: STORY25_VIEW_BOUNDS_DEV,
  stationTargetModelXZDev: STORY25_STATION_MODEL_TARGET_XZ_DEV,
  doubleSpanModelsDev: STORY25_DOUBLE_SPAN_MODELS_DEV,
  walkabilityStatus: 'fixed_center_plank_dev',
  spawnNote:
    'Indices 0,1 match READY upper-left & lower-right chef starts; indices 2,3 are authored _DEV per-kitchen placeholders.'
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

/** Static world-space interactive stations for Story 2-5 (`7x8` left ledge + `7x8` right ledge, `_DEV`). */
export const STORY25_STATIONS: readonly Kitchen34StationPlacement[] = [
  // Left kitchen north wall (`z = -2.45`, facing south `+Z`, pots + spacer/corner counters)
  createStation('s25_left_nw_corner', '좌측 상단 코너 작업대', 'counter', 'counter', -5.25, -2.45, 0),
  createStation('s25_left_north_1', '좌측 상단 작업대 1', 'counter', 'counter', -4.55, -2.45, 0),
  createStation('s25_hob_pot_1', '냄비 화구 1 (밥 삶기)', 'hob', 'hob', -3.85, -2.45, 0, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  createStation('s25_left_north_2', '좌측 상단 작업대 2', 'counter', 'counter', -3.15, -2.45, 0),
  createStation('s25_left_north_3', '좌측 상단 작업대 3', 'counter', 'counter', -2.45, -2.45, 0),
  createStation('s25_hob_pot_2', '냄비 화구 2 (밥 삶기)', 'hob', 'hob', -1.75, -2.45, 0, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  createStation('s25_left_ne_corner', '좌측 우상단 코너 작업대', 'counter', 'counter', -1.05, -2.45, 0),

  // Left kitchen outer west wall (`x = -5.25`, facing east `+X`: 2-tile sink/drainer + junction/wall + extinguisher + SW wall/corner)
  createStation('s25_sink', '싱크대·건조대 (C 설거지)', 'sink', 'sink', -5.25, -1.4, Math.PI / 2),
  // (-5.25, -0.35) is the track opening the left cart row slides through (final observation).
  createStation('s25_left_west_2', '서측 중단 연결 작업대', 'counter', 'counter', -5.25, 0.35, Math.PI / 2),
  createStation(
    STORY25_EXTINGUISHER_STAND_ID,
    '소화기 거치대',
    'counter',
    'counter',
    STORY25_EXTINGUISHER_STAND_XZ_DEV[0],
    STORY25_EXTINGUISHER_STAND_XZ_DEV[1],
    Math.PI / 2
  ),
  createStation('s25_left_sw_wall', '서측 하단 외벽 작업대', 'counter', 'counter', -5.25, 1.75, Math.PI / 2),
  createStation('s25_left_sw_corner', '좌측 하단 코너 작업대', 'counter', 'counter', -5.25, 2.45, Math.PI / 2),

  // Left center: the `z = -0.35` track row belongs to the moving cart rows (`STORY25_CART_ROWS_DEV`);
  // `z = +0.35` fixed counter row with 2 plates.
  createStation('s25_left_mid_1', '중앙 작업대 1', 'counter', 'counter', -4.55, 0.35, 0),
  createStation('s25_left_plate_1', '접시 작업대 1', 'counter', 'counter', -3.85, 0.35, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  createStation('s25_left_mid_2', '중앙 작업대 2', 'counter', 'counter', -3.15, 0.35, 0),
  createStation('s25_left_plate_2', '접시 작업대 2', 'counter', 'counter', -2.45, 0.35, 0, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  // Left bottom row (`z = +2.45`, facing north `-Z`: 3 chopping boards with spacer counters & SE corner)
  createStation('s25_board_1', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', -4.55, 2.45, Math.PI),
  createStation('s25_left_south_1', '좌측 하단 작업대 1', 'counter', 'counter', -3.85, 2.45, Math.PI),
  createStation('s25_board_2', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', -3.15, 2.45, Math.PI),
  createStation('s25_left_south_2', '좌측 하단 작업대 2', 'counter', 'counter', -2.45, 2.45, Math.PI),
  createStation('s25_board_3', '도마 3 (C 썰기)', 'chopping_board', 'chopping_board', -1.75, 2.45, Math.PI),
  createStation('s25_left_se_corner', '좌측 우하단 작업대', 'counter', 'counter', -1.05, 2.45, Math.PI),

  // Right kitchen north wall (`z = -2.45`, facing south `+Z`: 2-tile serving hatch + adjacent dirty plate return + corners)
  createStation('s25_right_nw_corner', '우측 좌상단 작업대', 'counter', 'counter', 1.05, -2.45, 0),
  createStation('s25_right_north_1', '우측 상단 작업대 1', 'counter', 'counter', 1.75, -2.45, 0),
  createStation('s25_serving', '배식대', 'serving_station', 'serving', 2.8, -2.45, 0),
  createStation(STORY25_PLATE_RETURN_ID, '더러운 접시 반환대', 'return_station', 'return', 3.85, -2.45, 0),
  createStation('s25_right_north_2', '우측 상단 작업대 2', 'counter', 'counter', 4.55, -2.45, 0),
  createStation('s25_right_ne_corner', '우측 상단 코너 작업대', 'counter', 'counter', 5.25, -2.45, 0),

  // Right middle horizontal counter bar: one row above the cart track (`z = -1.05`, transition_110/112);
  // cols `1.05, 1.75` stay open toward the plank.
  createStation('s25_right_mid_1', '우측 중앙 작업대 1', 'counter', 'counter', 2.45, -1.05, 0),
  createStation('s25_right_plate_3', '접시 작업대 3', 'counter', 'counter', 3.15, -1.05, 0, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  createStation('s25_right_mid_2', '우측 중앙 작업대 2', 'counter', 'counter', 3.85, -1.05, 0),
  createStation('s25_right_plate_4', '접시 작업대 4', 'counter', 'counter', 4.55, -1.05, 0, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),

  // Right kitchen outer east wall (`x = +5.25`, facing west `-X`: continuous wall + trash bin at lower east)
  createStation('s25_right_east_1', '동측 상단 작업대 1', 'counter', 'counter', 5.25, -1.75, -Math.PI / 2),
  createStation('s25_right_east_2', '동측 상단 작업대 2', 'counter', 'counter', 5.25, -1.05, -Math.PI / 2),
  // (5.25, -0.35) is the track opening the right cart row slides through (final observation).
  createStation('s25_right_east_4', '동측 중단 외벽 작업대', 'counter', 'counter', 5.25, 0.35, -Math.PI / 2),
  createStation('s25_trash', '쓰레기통 (폐기)', 'trash_bin', 'counter', 5.25, 1.05, -Math.PI / 2),
  createStation('s25_right_se_wall', '동측 하단 외벽 작업대', 'counter', 'counter', 5.25, 1.75, -Math.PI / 2),
  createStation('s25_right_se_corner', '우측 하단 코너 작업대', 'counter', 'counter', 5.25, 2.45, -Math.PI / 2),

  // Right bottom row (`z = +2.45`, facing north `-Z`: SW corner + 2 pan pairs with center spacer counter)
  createStation('s25_right_sw_corner', '우측 좌하단 작업대', 'counter', 'counter', 1.05, 2.45, Math.PI),
  createStation('s25_hob_pan_1', '팬 화구 1 (볶기)', 'hob', 'pan_hob', 1.75, 2.45, Math.PI, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  createStation('s25_hob_pan_2', '팬 화구 2 (볶기)', 'hob', 'pan_hob', 2.45, 2.45, Math.PI, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  createStation('s25_right_south_mid', '우측 하단 중앙 작업대', 'counter', 'counter', 3.15, 2.45, Math.PI),
  createStation('s25_hob_pan_3', '팬 화구 3 (볶기)', 'hob', 'pan_hob', 3.85, 2.45, Math.PI, {
    initialContainer: { containerId: 'pan_3', kind: 'pan' }
  }),
  createStation('s25_hob_pan_4', '팬 화구 4 (볶기)', 'hob', 'pan_hob', 4.55, 2.45, Math.PI, {
    initialContainer: { containerId: 'pan_4', kind: 'pan' }
  })
];

/** Collider boxes matching `.7` tiles plus `1.4` double-tile spans on `s25_sink` (along Z) and `s25_serving` (along X). */
export const STORY25_COLLISION_BOXES: readonly StaticBoxXZ[] = STORY25_STATIONS.map((station) => {
  const span = STORY25_DOUBLE_SPAN_STATION_HALF_XZ_DEV[station.stationId];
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

/**
 * Authored `_DEV` spawn poses:
 * - Indices 0, 1 match `03_ready_0005.png` (upper-left below `pot_1` & lower-right above `pan_3..4`).
 * - Indices 2, 3 place additional 3-4 player chefs cleanly on opposite half bays (unmeasured `_DEV`).
 */
export const STORY25_SPAWN_POSES_DEV: readonly IslandPlanarPose[] = [
  { x: -3.85, z: -1.4, yaw: 0 },
  { x: 3.85, z: 1.4, yaw: Math.PI },
  { x: -2.8, z: 1.4, yaw: 0 },
  { x: 2.45, z: 1.05, yaw: Math.PI }
];

export function getStory25SpawnForIndex(index: number): IslandPlanarPose {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const pose = STORY25_SPAWN_POSES_DEV[safeIndex % STORY25_SPAWN_POSES_DEV.length];
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

/** Resolves `chef_1`..`chef_N` actor IDs to `getStory25SpawnForIndex(0..N-1)`. */
export function getStory25CourseSpawnPose(actorId: string): IslandPlanarPose {
  const match = /(\d+)$/.exec(actorId);
  const slotIndex = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
  return getStory25SpawnForIndex(slotIndex);
}

/**
 * Story 2-5 cart rows (final observation, stage26 story25-reference-notes): two independent
 * 5-cell rows (4 crates + 1 empty worktop) on one fixed track at `z = -0.35`, mirrored order.
 * Home cell x are READY-relative world coordinates; the cart module slides them along X only.
 */
export const STORY25_CART_TRACK_Z_DEV = -0.35;
/** Train travel between "left row home" (t = 0, READY) and "right row home" (t = -shift). */
export const STORY25_CART_SHIFT_DEV = 4.2;

export interface Story25CartCellSpec {
  readonly stationId: string;
  readonly labelKo: string;
  readonly homeX: number;
  /** Crate ingredient; absent for the empty worktop cell (a plain counter). */
  readonly ingredientId?: string;
}

export interface Story25CartRowSpec {
  readonly rowId: 'left' | 'right';
  readonly homeCenterX: number;
  readonly rotationY: number;
  readonly cells: readonly Story25CartCellSpec[];
}

const CRATE_LABEL_KO: Readonly<Record<string, string>> = {
  tortilla: '토르티야 상자',
  beef: '소고기 상자',
  chicken: '닭고기 상자',
  rice: '쌀 상자'
};

function cartCell(row: 'l' | 'r', x: number, ingredientId?: string): Story25CartCellSpec {
  return ingredientId
    ? { stationId: `s25_cart_${row}_crate_${ingredientId}`, labelKo: CRATE_LABEL_KO[ingredientId] ?? '재료 상자', homeX: x, ingredientId }
    : { stationId: `s25_cart_${row}_worktop`, labelKo: '광차 빈 작업대', homeX: x };
}

export const STORY25_CART_ROWS_DEV: readonly Story25CartRowSpec[] = [
  {
    rowId: 'left',
    homeCenterX: -3.15,
    rotationY: Math.PI,
    cells: [
      cartCell('l', -4.55, 'tortilla'),
      cartCell('l', -3.85, 'beef'),
      cartCell('l', -3.15, 'chicken'),
      cartCell('l', -2.45, 'rice'),
      cartCell('l', -1.75)
    ]
  },
  {
    rowId: 'right',
    homeCenterX: 3.15,
    rotationY: 0,
    cells: [
      cartCell('r', 1.75),
      cartCell('r', 2.45, 'rice'),
      cartCell('r', 3.15, 'chicken'),
      cartCell('r', 3.85, 'beef'),
      cartCell('r', 4.55, 'tortilla')
    ]
  }
];

/** Cart cell stations at their home positions (crates and the empty worktop counter). */
export const STORY25_CART_CELL_STATIONS_HOME: readonly Kitchen34StationPlacement[] = STORY25_CART_ROWS_DEV.flatMap(
  (row) =>
    row.cells.map((cell) =>
      cell.ingredientId
        ? createStation(cell.stationId, cell.labelKo, 'ingredient_crate', 'crate', cell.homeX, STORY25_CART_TRACK_Z_DEV, row.rotationY, {
            defaultCrateIngredientId: cell.ingredientId
          })
        : createStation(cell.stationId, cell.labelKo, 'counter', 'counter', cell.homeX, STORY25_CART_TRACK_Z_DEV, row.rotationY)
    )
);
