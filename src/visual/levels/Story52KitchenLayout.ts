/**
 * Story 5-2 (Hot Air Balloon Fire Burger Kitchen) layout contract & source-grounded station/fire map.
 * Metric scale (0.7m/cell DEV), world bounds, sub-cell spawn coordinates, work heights, and fire
 * damage/extinguish/respawn timings are authored DEV values unless explicitly tagged as primary
 * observations from 2P footage (duo-1.jpg ~ duo-3.jpg & https://www.youtube.com/watch?v=uNxh-JFhFaE).
 */

export const STORY52_COURSE_ID = 'course_story_5_2_kitchen' as const;
export const STORY52_COURSE_TITLE_KO = '스토리 5-2 · 열기구 화염 버거 주방' as const;
export const STORY52_LEVEL_KEY = 'story-5-2' as const;

export const STORY52_GRID_STEP_DEV = 0.7;
export const STORY52_STATION_HALF_GRID_DEV = 0.35;
export const STORY52_DOUBLE_SPAN_HALF_GRID_DEV = 0.7;
export const STORY52_STATION_MODEL_TARGET_XZ_DEV = STORY52_GRID_STEP_DEV;
export const STORY52_FLOOR_TOP_Y_DEV = 0;

export const STORY52_OBSERVED_ROUND_DURATION_SECONDS = 240;
export const STORY52_DURATION_SECONDS_DEV = STORY52_OBSERVED_ROUND_DURATION_SECONDS;
export const STORY52_ROUND_DURATION_SECONDS_DEV = STORY52_OBSERVED_ROUND_DURATION_SECONDS;
export const STORY52_TIMER_START_POLICY = 'immediate_countdown_at_go_observed' as const;

export const STORY52_STAR_THRESHOLDS_2P_OBSERVED = {
  oneStar: 240,
  twoStar: 300,
  threeStar: 420,
  fourStar: 1100
} as const;
export const STORY52_STAR_THRESHOLDS_OBSERVED = STORY52_STAR_THRESHOLDS_2P_OBSERVED;
export const STORY52_STAR_THRESHOLD_STATUS =
  '2P star cutoffs (240 / 300 / 420 / 1100) are directly legible on the pre-round 5-2 loading screen at 00:08 of uNxh-JFhFaE; 1P/3P/4P scaling is not verified' as const;

export const STORY52_OBSERVED_RECIPE_IDS = [
  'base.burger.basic',
  'base.burger.cheese',
  'base.burger.cheese_lettuce',
  'base.burger.lettuce_tomato'
] as const;

export const STORY52_RECIPE_IDS = STORY52_OBSERVED_RECIPE_IDS;

export const STORY52_INITIAL_ORDER_RECIPE_IDS_OBSERVED = [
  'base.burger.cheese',
  'base.burger.lettuce_tomato',
  'base.burger.basic'
] as const;
export const STORY52_INITIAL_ORDER_RECIPE_IDS_DEV = STORY52_INITIAL_ORDER_RECIPE_IDS_OBSERVED;

export const STORY52_RECIPE_STATUS =
  'Four base burger catalog IDs are directly legible across extracted tickets: opening queue [cheese, lettuce_tomato, basic] at 00:15~00:30 (timers 03:58~03:43, sample30-tickets.png) plus cheese_lettuce in duo-1.jpg (02:55, uNxh-JFhFaE 01:18), duo-2.jpg (01:40, 02:33) and duo-3.jpg (00:01, 04:11)' as const;

export const STORY52_OBSERVED_CRATE_INGREDIENTS = [
  'burger_bun',
  'cheese',
  'beef',
  'tomato',
  'lettuce'
] as const;

export const STORY52_CRATE_INGREDIENTS = [
  'burger_bun',
  'cheese',
  'beef',
  'tomato',
  'lettuce',
  'burger_bun'
] as const;

export const STORY52_CRATE_INGREDIENT_STATUS =
  'All five center-island ingredient crates (burger_bun at North stem Col 5 Row 2; cheese Col 4 Row 4; beef Col 6 Row 4; tomato Col 4 Row 6; lettuce Col 6 Row 6) are directly legible at READY?/GO! (00:12~00:13) and loading still' as const;

export type Story52SurfaceId =
  | 'mainBasketDeck'
  | 'westServingBridge'
  | 'centralBurnerPit'
  | 'westDiningAnnexDecor';

export const STORY52_SURFACE_IDS = {
  mainBasketDeck: 'mainBasketDeck',
  westServingBridge: 'westServingBridge',
  centralBurnerPit: 'centralBurnerPit',
  westDiningAnnexDecor: 'westDiningAnnexDecor'
} as const satisfies Readonly<Record<Story52SurfaceId, Story52SurfaceId>>;

export interface Story52RectDev {
  readonly id: string;
  readonly surfaceId: Story52SurfaceId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function makeRect(
  id: string,
  surfaceId: Story52SurfaceId,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  y: number = STORY52_FLOOR_TOP_Y_DEV
): Story52RectDev {
  const round = (n: number) => Number(n.toFixed(4));
  const rMinX = round(minX);
  const rMaxX = round(maxX);
  const rMinZ = round(minZ);
  const rMaxZ = round(maxZ);
  return {
    id,
    surfaceId,
    x: round((rMinX + rMaxX) / 2),
    y: round(y),
    z: round((rMinZ + rMaxZ) / 2),
    width: round(rMaxX - rMinX),
    depth: round(rMaxZ - rMinZ),
    minX: rMinX,
    maxX: rMaxX,
    minZ: rMinZ,
    maxZ: rMaxZ
  };
}

function pointInRect(rect: Pick<Story52RectDev, 'minX' | 'maxX' | 'minZ' | 'maxZ'>, x: number, z: number): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

/**
 * Global coordinate frame centered on the 11x9 playable main balloon basket deck:
 * - Columns c in 0..10: x = (c - 5) * 0.7 -> [-3.5 .. +3.5] (cell bounds [-3.85, +3.85], width 7.7m DEV)
 * - Rows r in 1..9: z = (r - 5) * 0.7 -> [-2.8 .. +2.8] (cell bounds [-3.15, +3.15], depth 6.3m DEV)
 * - West dining annex sits outboard at Col -1 (serving hatch at [-4.55, -3.85], Rows 4..5 z=[-1.05, +0.35])
 */
export function story52ColX(col: number): number {
  return Number(((col - 5) * STORY52_GRID_STEP_DEV).toFixed(4));
}

export function story52RowZ(row: number): number {
  return Number(((row - 5) * STORY52_GRID_STEP_DEV).toFixed(4));
}

function cellRect(id: string, surfaceId: Story52SurfaceId, col: number, row: number): Story52RectDev {
  const cx = story52ColX(col);
  const cz = story52RowZ(row);
  return makeRect(
    id,
    surfaceId,
    cx - STORY52_STATION_HALF_GRID_DEV,
    cx + STORY52_STATION_HALF_GRID_DEV,
    cz - STORY52_STATION_HALF_GRID_DEV,
    cz + STORY52_STATION_HALF_GRID_DEV
  );
}

function spanCellsRect(
  id: string,
  surfaceId: Story52SurfaceId,
  minCol: number,
  maxCol: number,
  minRow: number,
  maxRow: number
): Story52RectDev {
  return makeRect(
    id,
    surfaceId,
    story52ColX(minCol) - STORY52_STATION_HALF_GRID_DEV,
    story52ColX(maxCol) + STORY52_STATION_HALF_GRID_DEV,
    story52RowZ(minRow) - STORY52_STATION_HALF_GRID_DEV,
    story52RowZ(maxRow) + STORY52_STATION_HALF_GRID_DEV
  );
}

export const STORY52_OFF_FLOOR_HAZARD = 'abyss' as const;

export const STORY52_ROOM_BOUNDS_DEV = {
  minX: -4.55,
  maxX: 4.2,
  minZ: -3.5,
  maxZ: 3.5
} as const;

export const STORY52_MOVEMENT_BOUNDS_DEV = {
  minX: -3.85,
  maxX: 3.85,
  minZ: -3.15,
  maxZ: 3.15
} as const;

export const STORY52_THROW_BOUNDS_DEV = {
  minX: -3.6,
  maxX: 3.6,
  minZ: -2.9,
  maxZ: 2.9
} as const;

export const STORY52_VIEW_BOUNDS_DEV = {
  minX: -6.8,
  maxX: 5.4,
  minY: -1.6,
  maxY: 3.6,
  minZ: -4.8,
  maxZ: 4.8
} as const;

export const STORY52_MAIN_DECK_FLOOR_DEV = spanCellsRect(
  's52_main_basket_deck',
  STORY52_SURFACE_IDS.mainBasketDeck,
  0,
  10,
  1,
  9
);

export const STORY52_FLOOR_RECTS_DEV: readonly Story52RectDev[] = [
  STORY52_MAIN_DECK_FLOOR_DEV
] as const;

export const STORY52_WALKABLE_RECTS_DEV: readonly Story52RectDev[] = STORY52_FLOOR_RECTS_DEV;

/**
 * Explicit topological corridors/aisles/bays carved out of the 11x9 main basket deck
 * around the outer counter perimeter (NW, N, NE, SW, S, SE) and central cross island.
 */
export const STORY52_AISLE_CORRIDORS_DEV = {
  westServingApproach: spanCellsRect('s52_aisle_west_serving_approach', 'mainBasketDeck', 0, 0, 4, 5),
  westMainAisle: spanCellsRect('s52_aisle_west_main', 'mainBasketDeck', 1, 2, 2, 8),
  westCenterWaistNotch: cellRect('s52_aisle_west_waist_notch', 'mainBasketDeck', 3, 5),
  nwChokeGap: cellRect('s52_aisle_nw_choke', 'mainBasketDeck', 2, 1),
  swChokeGap: cellRect('s52_aisle_sw_choke', 'mainBasketDeck', 2, 9),
  nwInnerBay: spanCellsRect('s52_bay_nw_inner', 'mainBasketDeck', 3, 4, 2, 3),
  neInnerBay: spanCellsRect('s52_bay_ne_inner', 'mainBasketDeck', 6, 7, 2, 3),
  swInnerBay: spanCellsRect('s52_bay_sw_inner', 'mainBasketDeck', 3, 4, 7, 8),
  seInnerBay: spanCellsRect('s52_bay_se_inner', 'mainBasketDeck', 6, 7, 7, 8),
  neChokeGap: cellRect('s52_aisle_ne_choke', 'mainBasketDeck', 8, 1),
  seChokeGap: cellRect('s52_aisle_se_choke', 'mainBasketDeck', 8, 9),
  eastCenterWaistNotch: cellRect('s52_aisle_east_waist_notch', 'mainBasketDeck', 7, 5),
  eastMainAisle: spanCellsRect('s52_aisle_east_main', 'mainBasketDeck', 8, 9, 2, 8),
  eastWallMidGap: cellRect('s52_aisle_east_wall_gap', 'mainBasketDeck', 10, 5)
} as const;

export const STORY52_NON_WALKABLE_DINING_ANNEX_DEV = makeRect(
  's52_west_dining_annex_decor',
  STORY52_SURFACE_IDS.westDiningAnnexDecor,
  -7.35,
  -3.85,
  -2.1,
  1.4
);

export const STORY52_MOVING_SURFACES_DEV: readonly never[] = [] as const;
export const STORY52_MOVING_SURFACE_STATUS =
  'fixed_hot_air_balloon_basket_deck: uNxh-JFhFaE (00:12~04:12) confirms the kitchen basket floor and counter islands remain stationary; dynamic stage hazard is fire ignition/spread rather than moving terrain' as const;

export const STORY52_STATION_IDS = {
  westPerimeter: {
    servingHatch: 's52_west_serving_hatch',
    nwCornerCounter: 's52_west_nw_corner_counter',
    nwArmCounter: 's52_west_nw_arm_counter',
    nwMidCounter: 's52_west_nw_mid_counter',
    panHobWest: 's52_west_pan_hob_1',
    choppingBoardWest: 's52_west_chopping_board',
    swMidCounter: 's52_west_sw_mid_counter',
    trashBin: 's52_west_trash_bin',
    swCornerCounter: 's52_west_sw_corner_counter',
    plateCounterSw: 's52_west_plate_1'
  },
  northBar: {
    choppingBoardNorth: 's52_north_chopping_board',
    counter1: 's52_north_counter_1',
    counter2: 's52_north_counter_2',
    counter3: 's52_north_counter_3',
    panHobNorth: 's52_north_pan_hob_2'
  },
  centerIsland: {
    crateBurgerBun: 's52_center_crate_burger_bun',
    northStemCounter: 's52_center_north_stem_counter',
    wingNwCounter: 's52_center_wing_nw_counter',
    crateCheese: 's52_center_crate_cheese',
    crateBeef: 's52_center_crate_beef',
    wingNeCounter: 's52_center_wing_ne_counter',
    waistWestCounter: 's52_center_waist_west_counter',
    waistEastCounter: 's52_center_waist_east_counter',
    wingSwCounter: 's52_center_wing_sw_counter',
    crateTomato: 's52_center_crate_tomato',
    southCoreCounter: 's52_center_south_core_counter',
    crateLettuce: 's52_center_crate_lettuce',
    wingSeCounter: 's52_center_wing_se_counter',
    sink: 's52_center_sink'
  },
  southBar: {
    plateCounterLeft: 's52_south_plate_2',
    counter1: 's52_south_counter_1',
    counter2: 's52_south_counter_2',
    counter3: 's52_south_counter_3',
    plateCounterRight: 's52_south_plate_3'
  },
  eastPerimeter: {
    neArmCounter: 's52_east_ne_arm_counter',
    neCornerCounter: 's52_east_ne_corner_counter',
    extinguisherCounter: 's52_east_extinguisher_counter',
    neMidCounter: 's52_east_ne_mid_counter',
    choppingBoardEast: 's52_east_chopping_board',
    panHobEast: 's52_east_pan_hob_3',
    seMidCounter: 's52_east_se_mid_counter',
    dirtyPlateReturn: 's52_east_plate_return',
    plateCounterSe: 's52_east_plate_4',
    seCornerCounter: 's52_east_se_corner_counter'
  }
} as const;

export const STORY52_SERVING_STATION_ID = STORY52_STATION_IDS.westPerimeter.servingHatch;
export const STORY52_PLATE_RETURN_ID = STORY52_STATION_IDS.eastPerimeter.dirtyPlateReturn;
export const STORY52_SINK_ID = STORY52_STATION_IDS.centerIsland.sink;
export const STORY52_TRASH_ID = STORY52_STATION_IDS.westPerimeter.trashBin;
export const STORY52_EXTINGUISHER_STAND_ID = STORY52_STATION_IDS.eastPerimeter.extinguisherCounter;
export const STORY52_CENTRAL_FIRE_PIT_ID = 's52_central_burner_pit' as const;

export const STORY52_HOB_STATION_IDS = [
  STORY52_STATION_IDS.westPerimeter.panHobWest,
  STORY52_STATION_IDS.northBar.panHobNorth,
  STORY52_STATION_IDS.eastPerimeter.panHobEast
] as const;

export const STORY52_BOARD_STATION_IDS = [
  STORY52_STATION_IDS.westPerimeter.choppingBoardWest,
  STORY52_STATION_IDS.northBar.choppingBoardNorth,
  STORY52_STATION_IDS.eastPerimeter.choppingBoardEast
] as const;

export const STORY52_CRATE_STATION_IDS = [
  STORY52_STATION_IDS.centerIsland.crateBurgerBun,
  STORY52_STATION_IDS.centerIsland.crateCheese,
  STORY52_STATION_IDS.centerIsland.crateBeef,
  STORY52_STATION_IDS.centerIsland.crateTomato,
  STORY52_STATION_IDS.centerIsland.crateLettuce
] as const;

export const STORY52_PLATE_STATION_IDS = [
  STORY52_STATION_IDS.westPerimeter.plateCounterSw,
  STORY52_STATION_IDS.southBar.plateCounterLeft,
  STORY52_STATION_IDS.southBar.plateCounterRight,
  STORY52_STATION_IDS.eastPerimeter.plateCounterSe
] as const;

export type Story52StationRole =
  | 'serving_station'
  | 'counter'
  | 'hob'
  | 'chopping_board'
  | 'trash_bin'
  | 'crate'
  | 'sink'
  | 'dirty_plate_return'
  | 'extinguisher_counter';

export interface Story52StationSlotDev {
  readonly stationId: string;
  readonly region: 'westPerimeter' | 'northBar' | 'centerIsland' | 'southBar' | 'eastPerimeter';
  readonly gridCell: string;
  readonly role: Story52StationRole;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotationY: number;
  readonly spanCellsXZ: readonly [number, number];
  readonly workPointXZ: readonly [number, number];
  readonly crateIngredient?: (typeof STORY52_OBSERVED_CRATE_INGREDIENTS)[number];
  readonly initialContainer?: {
    readonly containerId: string;
    readonly kind: 'pan' | 'plate' | 'extinguisher';
  };
}

function slot(
  stationId: string,
  region: Story52StationSlotDev['region'],
  gridCell: string,
  role: Story52StationRole,
  col: number,
  row: number,
  rotationY: number,
  workCol: number,
  workRow: number,
  options?: {
    readonly spanCellsXZ?: readonly [number, number];
    readonly crateIngredient?: Story52StationSlotDev['crateIngredient'];
    readonly initialContainer?: Story52StationSlotDev['initialContainer'];
  }
): Story52StationSlotDev {
  return {
    stationId,
    region,
    gridCell,
    role,
    x: story52ColX(col),
    y: STORY52_FLOOR_TOP_Y_DEV,
    z: story52RowZ(row),
    rotationY,
    spanCellsXZ: options?.spanCellsXZ ?? [1, 1],
    workPointXZ: [story52ColX(workCol), story52RowZ(workRow)],
    ...(options?.crateIngredient ? { crateIngredient: options.crateIngredient } : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

export const STORY52_STATION_SLOTS_DEV: readonly Story52StationSlotDev[] = [
  // West Serving Hatch bridging Col -1 across Rows 4..5 into the West dining annex
  slot(
    STORY52_STATION_IDS.westPerimeter.servingHatch,
    'westPerimeter',
    '-1,4..5',
    'serving_station',
    -1,
    4.5,
    Math.PI / 2,
    0,
    4,
    { spanCellsXZ: [1, 2] }
  ),

  // West NW L-counter (Cols 0..1, Rows 1..3)
  slot(STORY52_STATION_IDS.westPerimeter.nwCornerCounter, 'westPerimeter', '0,1', 'counter', 0, 1, 0, 1, 2),
  slot(STORY52_STATION_IDS.westPerimeter.nwArmCounter, 'westPerimeter', '1,1', 'counter', 1, 1, 0, 1, 2),
  slot(STORY52_STATION_IDS.westPerimeter.nwMidCounter, 'westPerimeter', '0,2', 'counter', 0, 2, Math.PI / 2, 1, 2),
  slot(STORY52_STATION_IDS.westPerimeter.panHobWest, 'westPerimeter', '0,3', 'hob', 0, 3, Math.PI / 2, 1, 3, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),

  // West SW L-counter (Cols 0..1, Rows 6..9)
  slot(STORY52_STATION_IDS.westPerimeter.choppingBoardWest, 'westPerimeter', '0,6', 'chopping_board', 0, 6, Math.PI / 2, 1, 6),
  slot(STORY52_STATION_IDS.westPerimeter.swMidCounter, 'westPerimeter', '0,7', 'counter', 0, 7, Math.PI / 2, 1, 7),
  slot(STORY52_STATION_IDS.westPerimeter.trashBin, 'westPerimeter', '0,8', 'trash_bin', 0, 8, Math.PI / 2, 1, 8),
  slot(STORY52_STATION_IDS.westPerimeter.swCornerCounter, 'westPerimeter', '0,9', 'counter', 0, 9, Math.PI, 1, 8),
  slot(STORY52_STATION_IDS.westPerimeter.plateCounterSw, 'westPerimeter', '1,9', 'counter', 1, 9, Math.PI, 1, 8, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),

  // North 5-cell bar (Cols 3..7, Row 1)
  slot(STORY52_STATION_IDS.northBar.choppingBoardNorth, 'northBar', '3,1', 'chopping_board', 3, 1, 0, 3, 2),
  slot(STORY52_STATION_IDS.northBar.counter1, 'northBar', '4,1', 'counter', 4, 1, 0, 4, 2),
  slot(STORY52_STATION_IDS.northBar.counter2, 'northBar', '5,1', 'counter', 5, 1, 0, 4, 2),
  slot(STORY52_STATION_IDS.northBar.counter3, 'northBar', '6,1', 'counter', 6, 1, 0, 6, 2),
  slot(STORY52_STATION_IDS.northBar.panHobNorth, 'northBar', '7,1', 'hob', 7, 1, 0, 7, 2, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),

  // Center Island stem & cross (Cols 3..7, Rows 2..8 surrounding the central burner pit)
  slot(STORY52_STATION_IDS.centerIsland.crateBurgerBun, 'centerIsland', '5,2', 'crate', 5, 2, 0, 4, 2, {
    crateIngredient: 'burger_bun'
  }),
  slot(STORY52_STATION_IDS.centerIsland.northStemCounter, 'centerIsland', '5,3', 'counter', 5, 3, 0, 4, 3),
  slot(STORY52_STATION_IDS.centerIsland.wingNwCounter, 'centerIsland', '3,4', 'counter', 3, 4, -Math.PI / 2, 3, 3),
  slot(STORY52_STATION_IDS.centerIsland.crateCheese, 'centerIsland', '4,4', 'crate', 4, 4, Math.PI, 4, 3, {
    crateIngredient: 'cheese'
  }),
  slot(STORY52_STATION_IDS.centerIsland.crateBeef, 'centerIsland', '6,4', 'crate', 6, 4, Math.PI, 6, 3, {
    crateIngredient: 'beef'
  }),
  slot(STORY52_STATION_IDS.centerIsland.wingNeCounter, 'centerIsland', '7,4', 'counter', 7, 4, Math.PI / 2, 7, 3),
  slot(STORY52_STATION_IDS.centerIsland.waistWestCounter, 'centerIsland', '4,5', 'counter', 4, 5, -Math.PI / 2, 3, 5),
  slot(STORY52_STATION_IDS.centerIsland.waistEastCounter, 'centerIsland', '6,5', 'counter', 6, 5, Math.PI / 2, 7, 5),
  slot(STORY52_STATION_IDS.centerIsland.wingSwCounter, 'centerIsland', '3,6', 'counter', 3, 6, -Math.PI / 2, 3, 7),
  slot(STORY52_STATION_IDS.centerIsland.crateTomato, 'centerIsland', '4,6', 'crate', 4, 6, 0, 4, 7, {
    crateIngredient: 'tomato'
  }),
  slot(STORY52_STATION_IDS.centerIsland.southCoreCounter, 'centerIsland', '5,6', 'counter', 5, 6, Math.PI, 4, 7),
  slot(STORY52_STATION_IDS.centerIsland.crateLettuce, 'centerIsland', '6,6', 'crate', 6, 6, 0, 6, 7, {
    crateIngredient: 'lettuce'
  }),
  slot(STORY52_STATION_IDS.centerIsland.wingSeCounter, 'centerIsland', '7,6', 'counter', 7, 6, Math.PI / 2, 7, 7),
  slot(STORY52_STATION_IDS.centerIsland.sink, 'centerIsland', '5,7..8', 'sink', 5, 7.5, Math.PI / 2, 6, 8, {
    spanCellsXZ: [1, 2]
  }),

  // South 5-cell bar (Cols 3..7, Row 9)
  slot(STORY52_STATION_IDS.southBar.plateCounterLeft, 'southBar', '3,9', 'counter', 3, 9, Math.PI, 3, 8, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  slot(STORY52_STATION_IDS.southBar.counter1, 'southBar', '4,9', 'counter', 4, 9, Math.PI, 4, 8),
  slot(STORY52_STATION_IDS.southBar.counter2, 'southBar', '5,9', 'counter', 5, 9, Math.PI, 4, 8),
  slot(STORY52_STATION_IDS.southBar.counter3, 'southBar', '6,9', 'counter', 6, 9, Math.PI, 6, 8),
  slot(STORY52_STATION_IDS.southBar.plateCounterRight, 'southBar', '7,9', 'counter', 7, 9, Math.PI, 7, 8, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),

  // East NE L-counter (Cols 9..10, Rows 1..4)
  slot(STORY52_STATION_IDS.eastPerimeter.neArmCounter, 'eastPerimeter', '9,1', 'counter', 9, 1, 0, 9, 2),
  slot(STORY52_STATION_IDS.eastPerimeter.neCornerCounter, 'eastPerimeter', '10,1', 'counter', 10, 1, 0, 9, 2),
  slot(
    STORY52_STATION_IDS.eastPerimeter.extinguisherCounter,
    'eastPerimeter',
    '10,2',
    'extinguisher_counter',
    10,
    2,
    -Math.PI / 2,
    9,
    2,
    { initialContainer: { containerId: 'extinguisher_1', kind: 'extinguisher' } }
  ),
  slot(STORY52_STATION_IDS.eastPerimeter.neMidCounter, 'eastPerimeter', '10,3', 'counter', 10, 3, -Math.PI / 2, 9, 3),
  slot(
    STORY52_STATION_IDS.eastPerimeter.choppingBoardEast,
    'eastPerimeter',
    '10,4',
    'chopping_board',
    10,
    4,
    -Math.PI / 2,
    9,
    4
  ),

  // East SE L-counter (Cols 9..10, Rows 6..9)
  slot(STORY52_STATION_IDS.eastPerimeter.panHobEast, 'eastPerimeter', '10,6', 'hob', 10, 6, -Math.PI / 2, 9, 6, {
    initialContainer: { containerId: 'pan_3', kind: 'pan' }
  }),
  slot(STORY52_STATION_IDS.eastPerimeter.seMidCounter, 'eastPerimeter', '10,7', 'counter', 10, 7, -Math.PI / 2, 9, 7),
  slot(
    STORY52_STATION_IDS.eastPerimeter.dirtyPlateReturn,
    'eastPerimeter',
    '10,8',
    'dirty_plate_return',
    10,
    8,
    -Math.PI / 2,
    9,
    8
  ),
  slot(STORY52_STATION_IDS.eastPerimeter.plateCounterSe, 'eastPerimeter', '9,9', 'counter', 9, 9, Math.PI, 9, 8, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),
  slot(STORY52_STATION_IDS.eastPerimeter.seCornerCounter, 'eastPerimeter', '10,9', 'counter', 10, 9, Math.PI, 9, 8)
] as const;

export const STORY52_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY52_SERVING_STATION_ID]: [
    STORY52_STATION_HALF_GRID_DEV,
    STORY52_DOUBLE_SPAN_HALF_GRID_DEV
  ],
  [STORY52_SINK_ID]: [
    STORY52_STATION_HALF_GRID_DEV,
    STORY52_DOUBLE_SPAN_HALF_GRID_DEV
  ]
};

export const STORY52_DOUBLE_SPAN_MODELS_DEV = {
  [STORY52_SERVING_STATION_ID]: {
    spanX: STORY52_GRID_STEP_DEV,
    spanZ: STORY52_GRID_STEP_DEV * 2,
    rotationY: Math.PI / 2
  },
  [STORY52_SINK_ID]: {
    spanX: STORY52_GRID_STEP_DEV,
    spanZ: STORY52_GRID_STEP_DEV * 2,
    rotationY: Math.PI / 2
  }
} as const;

export const STORY52_INITIAL_CONTAINER_IDS_DEV = [
  'pan_1',
  'pan_2',
  'pan_3',
  'plate_1',
  'plate_2',
  'plate_3',
  'plate_4',
  'extinguisher_1'
] as const;
export const STORY52_INITIAL_PAN_COUNT_OBSERVED = 3;
export const STORY52_INITIAL_PLATE_COUNT_OBSERVED = 4;
export const STORY52_REQUIRES_WASH_ON_RETURN = true;
export const STORY52_WASH_DURATION_TICKS_DEV = 2;
export const STORY52_RETURN_DELAY_TICKS_DEV = 4;
export const STORY52_PLATE_RETURN_MODE = 'dirty_return_requires_wash_dev' as const;

export const STORY52_CONTAINER_OBSERVATION_STATUS =
  '3 frying pans (West 0,3 / North 7,1 / East 10,6), 4 clean plates (SW 1,9 / S 3,9 / S 7,9 / SE 9,9), and 1 fire extinguisher (NE 10,2) are directly confirmed at READY?/GO! (00:12~00:13); stack heights above 1 and wash/return ticks are DEV' as const;

/**
 * Central balloon burner pit embedded in the middle of the center island (Col 5, Rows 4..5).
 * Continuously aflame from 04:00 READY? through 00:00 and blocks traversal/item placement.
 */
export const STORY52_CENTRAL_BURNER_HAZARD_DEV = {
  id: STORY52_CENTRAL_FIRE_PIT_ID,
  kind: 'permanent_central_burner_pit' as const,
  gridCells: ['5,4', '5,5'] as const,
  x: story52ColX(5),
  y: STORY52_FLOOR_TOP_Y_DEV,
  z: Number(((story52RowZ(4) + story52RowZ(5)) / 2).toFixed(4)),
  minX: Number((story52ColX(5) - STORY52_STATION_HALF_GRID_DEV).toFixed(4)),
  maxX: Number((story52ColX(5) + STORY52_STATION_HALF_GRID_DEV).toFixed(4)),
  minZ: Number((story52RowZ(4) - STORY52_STATION_HALF_GRID_DEV).toFixed(4)),
  maxZ: Number((story52RowZ(5) + STORY52_STATION_HALF_GRID_DEV).toFixed(4)),
  status:
    'observed_permanent: twin vertical glowing coils erupt inside the recessed center core (Col 5, Rows 4..5) throughout the entire round in uNxh-JFhFaE' as const
} as const;

export interface Story52FireHazardCellDev {
  readonly id: string;
  readonly zoneId: Story52FireZoneId;
  readonly gridCell: string;
  readonly surfaceKind: 'walkable_floor' | 'counter_or_appliance';
  readonly x: number;
  readonly z: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly firstObservedTimerText: string;
  readonly observedStatus: 'confirmed_in_footage';
}

export type Story52FireZoneId =
  | 'nw_inner_gate_fire_col3'
  | 'ne_inner_gate_fire_col7'
  | 'sw_inner_gate_fire_col3'
  | 'se_inner_gate_fire_col7'
  | 'east_aisle_barrier_row5'
  | 'west_aisle_and_perimeter_spread';

function fireCell(
  id: string,
  zoneId: Story52FireZoneId,
  col: number,
  row: number,
  surfaceKind: Story52FireHazardCellDev['surfaceKind'],
  firstObservedTimerText: string
): Story52FireHazardCellDev {
  const cx = story52ColX(col);
  const cz = story52RowZ(row);
  const half = STORY52_STATION_HALF_GRID_DEV;
  return {
    id,
    zoneId,
    gridCell: `${col},${row}`,
    surfaceKind,
    x: cx,
    z: cz,
    minX: Number((cx - half).toFixed(4)),
    maxX: Number((cx + half).toFixed(4)),
    minZ: Number((cz - half).toFixed(4)),
    maxZ: Number((cz + half).toFixed(4)),
    firstObservedTimerText,
    observedStatus: 'confirmed_in_footage'
  };
}

export const STORY52_FIRE_HAZARD_CELLS_DEV: readonly Story52FireHazardCellDev[] = [
  // Periodic 4-quadrant vertical flame gates across Col 3 & Col 7 (observed erupting cleanly at 02:34 / 01:39.6)
  fireCell('s52_fire_nw_gate_row2', 'nw_inner_gate_fire_col3', 3, 2, 'walkable_floor', '02:34'),
  fireCell('s52_fire_nw_gate_row3', 'nw_inner_gate_fire_col3', 3, 3, 'walkable_floor', '02:34'),
  fireCell('s52_fire_nw_board_ignited', 'nw_inner_gate_fire_col3', 3, 1, 'counter_or_appliance', '02:33'),

  fireCell('s52_fire_ne_gate_row2', 'ne_inner_gate_fire_col7', 7, 2, 'walkable_floor', '02:34'),
  fireCell('s52_fire_ne_gate_row3', 'ne_inner_gate_fire_col7', 7, 3, 'walkable_floor', '02:34'),
  fireCell('s52_fire_ne_pan_ignited', 'ne_inner_gate_fire_col7', 7, 1, 'counter_or_appliance', '02:33'),

  fireCell('s52_fire_sw_gate_row7', 'sw_inner_gate_fire_col3', 3, 7, 'walkable_floor', '02:34'),
  fireCell('s52_fire_sw_gate_row8', 'sw_inner_gate_fire_col3', 3, 8, 'walkable_floor', '02:34'),

  fireCell('s52_fire_se_gate_row7', 'se_inner_gate_fire_col7', 7, 7, 'walkable_floor', '02:34'),
  fireCell('s52_fire_se_gate_row8', 'se_inner_gate_fire_col7', 7, 8, 'walkable_floor', '02:34'),

  // East aisle horizontal 2-cell barrier blocking East N<->S travel (observed at 02:48, 02:08, 01:40 / duo-2.jpg)
  fireCell('s52_fire_east_aisle_col8_row5', 'east_aisle_barrier_row5', 8, 5, 'walkable_floor', '02:48'),
  fireCell('s52_fire_east_aisle_col9_row5', 'east_aisle_barrier_row5', 9, 5, 'walkable_floor', '02:48'),

  // Late-round West aisle + perimeter spread cells (observed at 00:43 / s52-t210.png & 00:01 / duo-3.jpg)
  fireCell('s52_fire_west_aisle_col1_row4', 'west_aisle_and_perimeter_spread', 1, 4, 'walkable_floor', '00:43'),
  fireCell('s52_fire_west_aisle_col1_row5', 'west_aisle_and_perimeter_spread', 1, 5, 'walkable_floor', '00:43'),
  fireCell('s52_fire_west_aisle_col2_row4', 'west_aisle_and_perimeter_spread', 2, 4, 'walkable_floor', '00:01'),
  fireCell('s52_fire_west_aisle_col2_row5', 'west_aisle_and_perimeter_spread', 2, 5, 'walkable_floor', '00:01'),
  fireCell('s52_fire_nw_corner_0_1', 'west_aisle_and_perimeter_spread', 0, 1, 'counter_or_appliance', '00:43'),
  fireCell('s52_fire_nw_choke_2_1', 'west_aisle_and_perimeter_spread', 2, 1, 'walkable_floor', '00:43'),
  fireCell('s52_fire_ne_choke_8_2', 'west_aisle_and_perimeter_spread', 8, 2, 'walkable_floor', '00:43'),
  fireCell('s52_fire_ne_corner_10_1', 'west_aisle_and_perimeter_spread', 10, 1, 'counter_or_appliance', '00:43'),
  fireCell('s52_fire_sw_corner_0_9', 'west_aisle_and_perimeter_spread', 0, 9, 'counter_or_appliance', '00:43'),
  fireCell('s52_fire_south_mid_5_9', 'west_aisle_and_perimeter_spread', 5, 9, 'counter_or_appliance', '01:40')
] as const;

export const STORY52_FIRE_HAZARD_ZONES_DEV = [
  {
    zoneId: 'nw_inner_gate_fire_col3' as const,
    role: 'quadrant_vertical_jet_gate',
    bounds: spanCellsRect('s52_fire_zone_nw_gate', 'mainBasketDeck', 3, 3, 2, 3),
    adjacentIgnitableStationIds: [STORY52_STATION_IDS.northBar.choppingBoardNorth]
  },
  {
    zoneId: 'ne_inner_gate_fire_col7' as const,
    role: 'quadrant_vertical_jet_gate',
    bounds: spanCellsRect('s52_fire_zone_ne_gate', 'mainBasketDeck', 7, 7, 2, 3),
    adjacentIgnitableStationIds: [STORY52_STATION_IDS.northBar.panHobNorth]
  },
  {
    zoneId: 'sw_inner_gate_fire_col3' as const,
    role: 'quadrant_vertical_jet_gate',
    bounds: spanCellsRect('s52_fire_zone_sw_gate', 'mainBasketDeck', 3, 3, 7, 8),
    adjacentIgnitableStationIds: [STORY52_STATION_IDS.southBar.plateCounterLeft]
  },
  {
    zoneId: 'se_inner_gate_fire_col7' as const,
    role: 'quadrant_vertical_jet_gate',
    bounds: spanCellsRect('s52_fire_zone_se_gate', 'mainBasketDeck', 7, 7, 7, 8),
    adjacentIgnitableStationIds: [STORY52_STATION_IDS.southBar.plateCounterRight]
  },
  {
    zoneId: 'east_aisle_barrier_row5' as const,
    role: 'aisle_horizontal_fire_barrier',
    bounds: spanCellsRect('s52_fire_zone_east_barrier', 'mainBasketDeck', 8, 9, 5, 5),
    adjacentIgnitableStationIds: []
  },
  {
    zoneId: 'west_aisle_and_perimeter_spread' as const,
    role: 'late_stage_aisle_and_perimeter_fires',
    bounds: spanCellsRect('s52_fire_zone_west_aisle', 'mainBasketDeck', 1, 2, 4, 5),
    adjacentIgnitableStationIds: [
      STORY52_STATION_IDS.westPerimeter.panHobWest,
      STORY52_STATION_IDS.westPerimeter.choppingBoardWest
    ]
  }
] as const;

export const STORY52_FIRE_TIMELINE_OBSERVATIONS = [
  {
    videoTimestamp: '00:12 (READY? / GO!)',
    timerText: '04:00',
    observation: 'Central burner pit (Col 5, Rows 4..5) active from opening frame; no floor or counter fires'
  },
  {
    videoTimestamp: '00:40',
    timerText: '03:33',
    observation: 'Right pan (10,6) warning / East aisle ember near (9,4)-(9,5); burning pan warning on left (0,3)'
  },
  {
    videoTimestamp: '01:18 (duo-1.jpg)',
    timerText: '02:55',
    observation: 'Central burner flares up above center cross; no active outer aisle fire bars yet'
  },
  {
    videoTimestamp: '01:25',
    timerText: '02:48',
    observation: 'Two green-bar fire cells ignite across East main aisle (8,5) & (9,5), blocking E-aisle N<->S travel'
  },
  {
    videoTimestamp: '01:39.6 ~ 01:41',
    timerText: '02:34 ~ 02:32',
    observation: '4 symmetrical vertical fire jets erupt simultaneously across Col 3 (Rows 2..3, 7..8) & Col 7 (Rows 2..3, 7..8), igniting North Board (3,1) and North Pan Hob (7,1); P1 extinguishes NW jet at 01:41'
  },
  {
    videoTimestamp: '02:05',
    timerText: '02:08',
    observation: 'East aisle (8,5)-(9,5) fire relights alongside central burner flare'
  },
  {
    videoTimestamp: '02:33 (duo-2.jpg)',
    timerText: '01:40',
    observation: 'East aisle (8,5)-(9,5) burning plus south bar counter (5,9) fire bar'
  },
  {
    videoTimestamp: '03:30',
    timerText: '00:43',
    observation: 'Late-round spread hits NW corner (0,1), NW choke (2,1), West aisle (1,4)-(1,5), SW corner (0,9), NE choke (8,2), and NE corner (10,1)'
  },
  {
    videoTimestamp: '04:11 (duo-3.jpg)',
    timerText: '00:01',
    observation: 'Dense end-of-round fires cover West/North/East aisles around pan hobs and chopping boards'
  }
] as const;

export const STORY52_FIRE_HAZARD_POLICY_DEV = {
  centralPitPermanent: true,
  centralPitBlocksMovement: true,
  extinguisherStationId: STORY52_EXTINGUISHER_STAND_ID,
  initialExtinguisherCountObserved: 1,
  waveCooldownSecondsDev: 28,
  activeBurnDurationSecondsDev: 14,
  extinguishSprayDurationSecondsDev: 1.2,
  spreadsToAdjacentFloorOrCounterDev: true,
  status:
    'Observed: central burner pit (5,4..5) burns permanently, East aisle (8..9,5) & 4 inner-bay vertical gates (Col 3/7, Rows 2..3 & 7..8) erupt mid-round, and late-round embers reach perimeter aisles/counters; exact wave RNG/schedule, HP bar numeric pool, and damage/burnout rates remain unmeasured DEV'
} as const;

export function isStory52PointInCentralBurnerPit(x: number, z: number): boolean {
  return pointInRect(STORY52_CENTRAL_BURNER_HAZARD_DEV, x, z);
}

export function getStory52FireHazardCellAtPoint(
  x: number,
  z: number
): Story52FireHazardCellDev | null {
  return STORY52_FIRE_HAZARD_CELLS_DEV.find((cell) => pointInRect(cell, x, z)) ?? null;
}

export function getStory52FireHazardZoneAtPoint(
  x: number,
  z: number
): (typeof STORY52_FIRE_HAZARD_ZONES_DEV)[number] | null {
  return STORY52_FIRE_HAZARD_ZONES_DEV.find((zone) => pointInRect(zone.bounds, x, z)) ?? null;
}

export interface Story52SpawnPoseDev {
  readonly spawnId: string;
  readonly roleStatus: 'observed_2p_go_frame' | 'authored_dev_3p_4p';
  readonly gridCell: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/**
 * Default actor spawn sequence [P1 West-SW, P2 East-NE, P3 West-NW DEV, P4 East-SE DEV]:
 * - Matches 04:00 READY?/GO! 2P capture (s52-ready-12s.png & s52-ready-13s.png) where
 *   chef_1 (Blue) spawns in the lower-left West aisle adjacent to (0,7) and
 *   chef_2 (Red) spawns in the upper-right East aisle adjacent to (10,3).
 */
export const STORY52_SPAWN_POSES_DEV: readonly Story52SpawnPoseDev[] = [
  {
    spawnId: 's52_spawn_1_west_sw',
    roleStatus: 'observed_2p_go_frame',
    gridCell: '1..2,7',
    x: -2.45,
    y: STORY52_FLOOR_TOP_Y_DEV,
    z: story52RowZ(7),
    yaw: 0
  },
  {
    spawnId: 's52_spawn_2_east_ne',
    roleStatus: 'observed_2p_go_frame',
    gridCell: '8..9,3',
    x: 2.45,
    y: STORY52_FLOOR_TOP_Y_DEV,
    z: story52RowZ(3),
    yaw: 0
  },
  {
    spawnId: 's52_spawn_3_west_nw_dev',
    roleStatus: 'authored_dev_3p_4p',
    gridCell: '1..2,3',
    x: -2.45,
    y: STORY52_FLOOR_TOP_Y_DEV,
    z: story52RowZ(3),
    yaw: 0
  },
  {
    spawnId: 's52_spawn_4_east_se_dev',
    roleStatus: 'authored_dev_3p_4p',
    gridCell: '8..9,7',
    x: 2.45,
    y: STORY52_FLOOR_TOP_Y_DEV,
    z: story52RowZ(7),
    yaw: 0
  }
] as const;

export function getStory52SpawnPose(actorId: string): Story52SpawnPoseDev {
  const suffix = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  const index = Number.isFinite(suffix)
    ? Math.max(0, Math.floor(suffix) - 1) % STORY52_SPAWN_POSES_DEV.length
    : 0;
  return STORY52_SPAWN_POSES_DEV[index];
}

export const STORY52_SPAWN_STATUS =
  '2P READY?/GO! frames (00:12~00:13 in uNxh-JFhFaE) directly confirm chef_1 in the lower-left West aisle (x~-2.45, z~1.4) and chef_2 in the upper-right East aisle (x~+2.45, z~-1.4); 3P/4P slots and sub-cell coordinates remain DEV' as const;

export const STORY52_GEOMETRY_STATUS =
  '11x9 interior counter/aisle grid topology, double-span West serving hatch & South-Center sink, center 5-crate cross + burner pit (5,4..5), aisle choke points, and fire locations are directly confirmed from uNxh-JFhFaE & duo-1..3.jpg; metric step (0.7m/cell), wall/work heights, collision bounds, and spawn decimals are authored DEV values' as const;

export function isStory52PointOnDeckFloor(x: number, z: number): boolean {
  return STORY52_WALKABLE_RECTS_DEV.some((rect) => pointInRect(rect, x, z));
}

export function isStory52PointBlockedByStationOrBurner(x: number, z: number): boolean {
  if (isStory52PointInCentralBurnerPit(x, z)) {
    return true;
  }
  return STORY52_STATION_SLOTS_DEV.some((slotItem) => {
    const [spanX, spanZ] = slotItem.spanCellsXZ;
    const halfX = (spanX * STORY52_GRID_STEP_DEV) / 2;
    const halfZ = (spanZ * STORY52_GRID_STEP_DEV) / 2;
    return (
      x >= slotItem.x - halfX &&
      x <= slotItem.x + halfX &&
      z >= slotItem.z - halfZ &&
      z <= slotItem.z + halfZ
    );
  });
}

export function isStory52PointWalkable(x: number, z: number): boolean {
  return isStory52PointOnDeckFloor(x, z) && !isStory52PointBlockedByStationOrBurner(x, z);
}

export const STORY52_SOURCE_METADATA = {
  title: 'Overcooked! 2 Story 5-2 primary 2P gameplay recording & capture pack',
  videoUrl: 'https://www.youtube.com/watch?v=uNxh-JFhFaE',
  rankingsUrl: 'https://overcooked.greeny.dev/overcooked-2/story/5-2/2p',
  localPreviewPackPath: '%TEMP%/overcook-story52-original-reference/',
  localReferenceFiles: ['duo-1.jpg', 'duo-2.jpg', 'duo-3.jpg'],
  checkedTimestamps: [
    {
      source: 'uNxh-JFhFaE @ 00:08',
      inGameTimer: 'LOADING (5-2)',
      note: '2P star thresholds (240 / 300 / 420 / 1100) and clean pre-round overhead map showing 11x9 basket topology'
    },
    {
      source: 'uNxh-JFhFaE @ 00:12~00:13',
      inGameTimer: '04:00 (READY? / GO!)',
      note: 'Confirm chef_1 lower-left West aisle spawn, chef_2 upper-right East aisle spawn, 3 pans (0,3 / 7,1 / 10,6), 4 plates (1,9 / 3,9 / 7,9 / 9,9), extinguisher (10,2), 5 crates, central pit (5,4..5), and East mid-wall gap (10,5)'
    },
    {
      source: 'uNxh-JFhFaE @ 00:15~00:30 (sample30-tickets.png)',
      inGameTimer: '03:58 ~ 03:43',
      note: 'Opening 3 orders [cheese, lettuce_tomato, basic]; cooking patties in pans and chopping tomato/lettuce on boards'
    },
    {
      source: 'duo-1.jpg (uNxh-JFhFaE @ 01:18)',
      inGameTimer: '02:55',
      note: 'Score 316 (Tip x4); 4 active orders confirm base.burger.cheese_lettuce alongside cheese/basic; central burner roaring'
    },
    {
      source: 'uNxh-JFhFaE @ 01:25',
      inGameTimer: '02:48',
      note: 'East main aisle fire barrier (8,5)-(9,5) ignites blocking N<->S travel along East lane'
    },
    {
      source: 'uNxh-JFhFaE @ 01:39.6 ~ 01:41',
      inGameTimer: '02:34 ~ 02:32',
      note: 'Four symmetrical vertical fire gates ignite across Col 3 (Rows 2..3, 7..8) & Col 7 (Rows 2..3, 7..8), spreading onto North Board (3,1) & Pan 2 (7,1)'
    },
    {
      source: 'duo-2.jpg (uNxh-JFhFaE @ 02:33)',
      inGameTimer: '01:40',
      note: 'Score 740 (Tip x4); East aisle fire (8,5)-(9,5) + south counter (5,9) fire bar + 5 concurrent burger tickets'
    },
    {
      source: 'uNxh-JFhFaE @ 03:30',
      inGameTimer: '00:43',
      note: 'Late-round spread hits (0,1), (2,1), (1,4)-(1,5), (0,9), (8,2), (10,1)'
    },
    {
      source: 'duo-3.jpg (uNxh-JFhFaE @ 04:11)',
      inGameTimer: '00:01',
      note: 'Score 1300 (Tip x4); dense multi-aisle fires across West/North/East lanes'
    }
  ],
  roundDurationObservedSeconds: STORY52_OBSERVED_ROUND_DURATION_SECONDS,
  starThresholds2pObserved: STORY52_STAR_THRESHOLDS_2P_OBSERVED,
  observedRecipes: STORY52_OBSERVED_RECIPE_IDS,
  crateIngredients: STORY52_OBSERVED_CRATE_INGREDIENTS,
  spawnStatus: STORY52_SPAWN_STATUS,
  geometryStatus: STORY52_GEOMETRY_STATUS,
  unverified: [
    'Exact world metric scale per grid cell (0.7m authored DEV).',
    '1P, 3P, and 4P spawn positions, star thresholds, and any count differences.',
    'Exact fire wave RNG/interval cooldown, burn HP numeric pool, spread ticks, extinguisher cone radius, and extinguish duration DEV.',
    'Plate wash duration ticks, dirty return delay ticks, chopping/cooking/burn timings, and wall/station collider thicknesses DEV.'
  ]
} as const;
