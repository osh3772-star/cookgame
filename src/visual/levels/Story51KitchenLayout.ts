/**
 * Story 5-1 (Canal Raft Kitchen) playable layout contract & source-grounded station map.
 * All dimensions, grid metric steps (0.7m/cell DEV), world bounds, travel speeds and sub-cell
 * spawn coordinates are authored DEV values unless explicitly tagged as primary observations.
 */

export const STORY51_COURSE_ID = 'course_story_5_1_kitchen' as const;
export const STORY51_COURSE_TITLE_KO = '스토리 5-1 · 운하 뗏목 주방' as const;
export const STORY51_LEVEL_KEY = 'story-5-1' as const;

export const STORY51_GRID_STEP_DEV = 0.7;
export const STORY51_STATION_HALF_GRID_DEV = 0.35;
export const STORY51_DOUBLE_SPAN_HALF_GRID_DEV = 0.7;
export const STORY51_STATION_MODEL_TARGET_XZ_DEV = STORY51_GRID_STEP_DEV;
export const STORY51_FLOOR_TOP_Y_DEV = 0;
export const STORY51_RAFT_DECK_TOP_Y_DEV = 0;

export const STORY51_OBSERVED_ROUND_DURATION_SECONDS = 240;
export const STORY51_DURATION_SECONDS_DEV = STORY51_OBSERVED_ROUND_DURATION_SECONDS;
export const STORY51_ROUND_DURATION_SECONDS_DEV = STORY51_OBSERVED_ROUND_DURATION_SECONDS;

export const STORY51_OBSERVED_RECIPE_IDS = [
  'base.sushi.cucumber',
  'base.sushi.fish',
  'base.sushi.mixed',
  'base.burger.basic'
] as const;

export const STORY51_RECIPE_IDS = STORY51_OBSERVED_RECIPE_IDS;

export const STORY51_INITIAL_ORDER_RECIPE_IDS_DEV = [
  'base.sushi.mixed',
  'base.burger.basic'
] as const;

export const STORY51_RECIPE_STATUS =
  'all four base catalog recipes (fish/cucumber/mixed sushi + basic burger) appear together at 01:24 in story51-duo-preview-2.jpg (FdyGVlYQI4o); exact playback mm:ss scrub and initial order queue seed remain unverified DEV' as const;

export const STORY51_CRATE_INGREDIENTS = [
  'burger_bun',
  'nori',
  'rice',
  'cucumber',
  'beef',
  'fish'
] as const;

export const STORY51_CRATE_INGREDIENT_STATUS =
  'all six ingredient crates are directly legible on the two inner row-5 peninsulas in overhead map and mid-round stills' as const;

export const STORY51_STAR_THRESHOLDS_OBSERVED = null;
export const STORY51_STAR_THRESHOLD_STATUS =
  'unmeasured: star threshold point cutoffs were not scraped from rankings pages' as const;

export type Story51SurfaceId =
  | 'leftBank'
  | 'rightBank'
  | 'canalWater'
  | 'movingRaft'
  | 'raftWestDeck'
  | 'raftEastDeck'
  | 'raftCenterSpine';

export const STORY51_SURFACE_IDS = {
  leftBank: 'leftBank',
  rightBank: 'rightBank',
  canalWater: 'canalWater',
  movingRaft: 'movingRaft',
  raftWestDeck: 'raftWestDeck',
  raftEastDeck: 'raftEastDeck',
  raftCenterSpine: 'raftCenterSpine'
} as const satisfies Readonly<Record<Story51SurfaceId, Story51SurfaceId>>;

export type Story51RaftId = 'canalRaft';
export const STORY51_RAFT_ID: Story51RaftId = 'canalRaft';

export interface Story51RectDev {
  readonly id: string;
  readonly surfaceId: Story51SurfaceId;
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
  surfaceId: Story51SurfaceId,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  y: number = STORY51_FLOOR_TOP_Y_DEV
): Story51RectDev {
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

function pointInRect(rect: Story51RectDev, x: number, z: number): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

/**
 * Global coordinate frame centered on the playable canal midpoint:
 * - Left bank occupies 6 cols x 8 rows: x in [-7.0, -2.8], z in [-2.8, +2.8]
 * - Central canal spans 8 DEV cols x 8 rows: x in [-2.8, +2.8], z in [-2.8, +2.8]
 * - Right bank occupies 6 cols x 8 rows: x in [+2.8, +7.0], z in [-2.8, +2.8]
 * - Row centers r in 0..7 are z = -2.45 + r * 0.7 (Row 0 top counter strip .. Row 7 bottom strip)
 */
export const STORY51_ROOM_BOUNDS_DEV = {
  minX: -7.0,
  maxX: 7.0,
  minZ: -2.8,
  maxZ: 3.15
} as const;

export const STORY51_OFF_FLOOR_HAZARD = 'water' as const;

export const STORY51_BANK_BOUNDS_DEV = {
  leftBank: makeRect('s51_left_bank_footprint', 'leftBank', -7.0, -2.8, -2.8, 2.8),
  canalWater: makeRect('s51_canal_water_bounds', 'canalWater', -2.8, 2.8, -2.8, 2.8),
  rightBank: makeRect('s51_right_bank_footprint', 'rightBank', 2.8, 7.0, -2.8, 2.8)
} as const;

export const STORY51_FIXED_WALKABLE_RECTS_DEV: readonly Story51RectDev[] = [
  // Left Bank (6x8 grid: L0..L5 cols, rows 0..7)
  // Rows 1..4, cols L1..L5 (5 x 4 walkable bay)
  makeRect('s51_left_walk_main', 'leftBank', -6.3, -2.8, -2.1, 0.7),
  // Row 5 east of crate peninsula (cols L4..L5)
  makeRect('s51_left_walk_row5_aisle', 'leftBank', -4.2, -2.8, 0.7, 1.4),
  // Row 6 south L-turn corridor (cols L3..L5)
  makeRect('s51_left_walk_row6_aisle', 'leftBank', -4.9, -2.8, 1.4, 2.1),
  // Row 7 curb pocket east of trash bin (col L5)
  makeRect('s51_left_walk_row7_pocket', 'leftBank', -3.5, -2.8, 2.1, 2.8),

  // Right Bank (6x8 grid: R0..R5 cols, rows 0..7)
  // Rows 1..4, cols R0..R4 (5 x 4 walkable bay)
  makeRect('s51_right_walk_main', 'rightBank', 2.8, 6.3, -2.1, 0.7),
  // Row 5 west of crate peninsula (cols R0..R1)
  makeRect('s51_right_walk_row5_aisle', 'rightBank', 2.8, 4.2, 0.7, 1.4),
  // Row 6 south L-turn corridor (cols R0..R2)
  makeRect('s51_right_walk_row6_aisle', 'rightBank', 2.8, 4.9, 1.4, 2.1),
  // Row 7 curb pocket west of fire extinguisher counter (col R0)
  makeRect('s51_right_walk_row7_pocket', 'rightBank', 2.8, 3.5, 2.1, 2.8)
] as const;

/**
 * Exterior decorative bank cutouts outside the southern counter arms:
 * closed off from gameplay by continuous surrounding counter lines.
 */
export const STORY51_NON_WALKABLE_EXTERIOR_CUTOUTS_DEV = {
  leftCherryTreeCourtyard: makeRect('s51_left_sw_courtyard', 'leftBank', -7.0, -5.6, 1.4, 2.8),
  rightSpectatorBenchCorner: makeRect('s51_right_se_courtyard', 'rightBank', 5.6, 7.0, 1.4, 2.8),
  northArchedBridgeDecor: { minX: -2.8, maxX: 2.8, minZ: -4.2, maxZ: -2.1 },
  southRedParapetBridgeDecor: { minX: -2.8, maxX: 2.8, minZ: 2.8, maxZ: 4.55 }
} as const;

/**
 * Moving Raft local coordinate frame (centered on spine X = 0):
 * - West wooden plank deck: localX in [-1.4, -0.35], z in [-1.4, +2.8] (Rows 2..7; width 1.05m DEV)
 * - Center counter spine: localX in [-0.35, +0.35], z in [-2.1, +2.8] (Rows 1..7; protrudes 1 row north)
 * - East wooden plank deck: localX in [+0.35, +1.4], z in [-1.4, +2.8] (Rows 2..7; width 1.05m DEV)
 * Note: Because the spine spans Rows 1..7 and north planks start at Row 2, westDeck and eastDeck are
 * separated across the spine; chefs switch raft sides via a docked bank.
 */
export const STORY51_RAFT_LOCAL_DECK_RECTS_DEV = {
  westDeck: makeRect(
    's51_raft_local_west_deck',
    'raftWestDeck',
    -1.4,
    -0.35,
    -1.4,
    2.8,
    STORY51_RAFT_DECK_TOP_Y_DEV
  ),
  eastDeck: makeRect(
    's51_raft_local_east_deck',
    'raftEastDeck',
    0.35,
    1.4,
    -1.4,
    2.8,
    STORY51_RAFT_DECK_TOP_Y_DEV
  )
} as const;

export const STORY51_RAFT_LOCAL_SPINE_BLOCKER_DEV = makeRect(
  's51_raft_local_spine_blocker',
  'raftCenterSpine',
  -0.35,
  0.35,
  -2.1,
  2.8,
  STORY51_RAFT_DECK_TOP_Y_DEV
);

export const STORY51_RAFT_LOCAL_OVERALL_BOUNDS_DEV = makeRect(
  's51_raft_local_overall_bounds',
  'movingRaft',
  -1.4,
  1.4,
  -2.1,
  2.8,
  STORY51_RAFT_DECK_TOP_Y_DEV
);

export const STORY51_RAFT_DOCKED_OFFSETS_DEV = {
  left: -1.4,
  center: 0,
  right: 1.4
} as const;

export const STORY51_RAFT_TRAVEL_BOUNDS_X_DEV = {
  minOffsetX: STORY51_RAFT_DOCKED_OFFSETS_DEV.left,
  maxOffsetX: STORY51_RAFT_DOCKED_OFFSETS_DEV.right,
  initialOffsetX: STORY51_RAFT_DOCKED_OFFSETS_DEV.right,
  centeredOffsetX: STORY51_RAFT_DOCKED_OFFSETS_DEV.center,
  fixedY: STORY51_RAFT_DECK_TOP_Y_DEV,
  fixedZ: 0
} as const;

export const STORY51_RAFT_CONTROL_POLICY_DEV = {
  raftId: STORY51_RAFT_ID,
  axis: 'x' as const,
  controllerStationId: 's51_raft_joystick',
  initialDockState: 'docked_right' as const,
  initialOffsetXDev: STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX,
  minOffsetXDev: STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.minOffsetX,
  maxOffsetXDev: STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.maxOffsetX,
  horizontalSpeedUnitsPerSecDev: 2.1,
  interactionRuleStatus:
    'observed: player stands adjacent to the center joystick (Row 4) and steers horizontal East-West motion across the canal; hold vs toggle input, speed, inertia and bank dock bump physics are unmeasured DEV'
} as const;

export function story51ClampRaftOffsetX(offsetX: number): number {
  if (!Number.isFinite(offsetX)) {
    return STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX;
  }
  return Math.max(
    STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.minOffsetX,
    Math.min(STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.maxOffsetX, Number(offsetX.toFixed(4)))
  );
}

export function story51RaftFloorRectsAt(
  offsetX: number = STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
): { readonly westDeck: Story51RectDev; readonly eastDeck: Story51RectDev } {
  const dx = story51ClampRaftOffsetX(offsetX);
  const w = STORY51_RAFT_LOCAL_DECK_RECTS_DEV.westDeck;
  const e = STORY51_RAFT_LOCAL_DECK_RECTS_DEV.eastDeck;
  return {
    westDeck: makeRect('s51_raft_world_west_deck', 'raftWestDeck', w.minX + dx, w.maxX + dx, w.minZ, w.maxZ, w.y),
    eastDeck: makeRect('s51_raft_world_east_deck', 'raftEastDeck', e.minX + dx, e.maxX + dx, e.minZ, e.maxZ, e.y)
  };
}

export function story51RaftSpineRectAt(
  offsetX: number = STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
): Story51RectDev {
  const dx = story51ClampRaftOffsetX(offsetX);
  const s = STORY51_RAFT_LOCAL_SPINE_BLOCKER_DEV;
  return makeRect('s51_raft_world_spine_blocker', 'raftCenterSpine', s.minX + dx, s.maxX + dx, s.minZ, s.maxZ, s.y);
}

const STORY51_INITIAL_RAFT_WORLD_DECKS_DEV = story51RaftFloorRectsAt(
  STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
);

/**
 * Unified initial-pose walkable rects (fixed left/right banks plus initial docked-right raft decks).
 * Note: Under a purely static layout (no runtime raft motion), the canal gap [-2.8, 0.0] west of
 * westDeck and the center raft spine divide the three regions; runtime raft motion bridges them.
 */
export const STORY51_FLOOR_RECTS_DEV: readonly Story51RectDev[] = [
  ...STORY51_FIXED_WALKABLE_RECTS_DEV,
  STORY51_INITIAL_RAFT_WORLD_DECKS_DEV.westDeck,
  STORY51_INITIAL_RAFT_WORLD_DECKS_DEV.eastDeck
] as const;

export const STORY51_MOVING_SURFACES_DEV = [
  {
    surfaceId: STORY51_SURFACE_IDS.movingRaft,
    raftId: STORY51_RAFT_ID,
    controllerStationId: 's51_raft_joystick',
    motionKind: 'player_steered_horizontal_raft' as const,
    axis: 'x' as const,
    initialDockState: 'docked_right' as const,
    minOffsetXDev: STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.minOffsetX,
    maxOffsetXDev: STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.maxOffsetX,
    initialOffsetXDev: STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX,
    localWalkableRectsDev: STORY51_RAFT_LOCAL_DECK_RECTS_DEV,
    localSpineBlockerDev: STORY51_RAFT_LOCAL_SPINE_BLOCKER_DEV,
    status: STORY51_RAFT_CONTROL_POLICY_DEV.interactionRuleStatus
  }
] as const;

export function isStory51PointOnFixedBank(x: number, z: number): boolean {
  return STORY51_FIXED_WALKABLE_RECTS_DEV.some((rect) => pointInRect(rect, x, z));
}

export function isStory51PointOnRaftDeck(
  x: number,
  z: number,
  raftOffsetX: number = STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
): boolean {
  const { westDeck, eastDeck } = story51RaftFloorRectsAt(raftOffsetX);
  return pointInRect(westDeck, x, z) || pointInRect(eastDeck, x, z);
}

export function isStory51PointWalkable(
  x: number,
  z: number,
  raftOffsetX: number = STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
): boolean {
  return isStory51PointOnFixedBank(x, z) || isStory51PointOnRaftDeck(x, z, raftOffsetX);
}

export function isStory51PointInCanalHazard(
  x: number,
  z: number,
  raftOffsetX: number = STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
): boolean {
  if (!pointInRect(STORY51_BANK_BOUNDS_DEV.canalWater, x, z)) {
    return false;
  }
  const { westDeck, eastDeck } = story51RaftFloorRectsAt(raftOffsetX);
  const spine = story51RaftSpineRectAt(raftOffsetX);
  return !pointInRect(westDeck, x, z) && !pointInRect(eastDeck, x, z) && !pointInRect(spine, x, z);
}

export const STORY51_MOVEMENT_BOUNDS_DEV = {
  minX: -6.3,
  maxX: 6.3,
  minZ: -2.1,
  maxZ: 2.8
} as const;

export const STORY51_THROW_BOUNDS_DEV = {
  minX: -6.0,
  maxX: 6.0,
  minZ: -1.85,
  maxZ: 2.55
} as const;

export const STORY51_VIEW_BOUNDS_DEV = {
  minX: -8.2,
  maxX: 8.2,
  minY: -1.6,
  maxY: 3.6,
  minZ: -4.2,
  maxZ: 4.2
} as const;

export const STORY51_STATION_IDS = {
  leftBank: {
    counterNw: 's51_left_counter_nw',
    counterNorth1: 's51_left_counter_north_1',
    hobPanNorth: 's51_left_hob_pan_north',
    counterNorth2: 's51_left_counter_north_2',
    hobPotNorth: 's51_left_hob_pot_north',
    counterNe: 's51_left_counter_ne',
    hobPotWest: 's51_left_hob_pot_west',
    counterWest1: 's51_left_counter_west_1',
    hobPanWest: 's51_left_hob_pan_west',
    counterWest2: 's51_left_counter_west_2',
    counterSw: 's51_left_counter_sw',
    crateBurgerBun: 's51_left_crate_burger_bun',
    crateNori: 's51_left_crate_nori',
    crateRice: 's51_left_crate_rice',
    counterSouthStep: 's51_left_counter_south_step',
    counterSouthCorner: 's51_left_counter_south_corner',
    counterSouthMid: 's51_left_counter_south_mid',
    trashBin: 's51_left_trash'
  },
  rightBank: {
    choppingBoard1: 's51_right_board_1',
    counterNorth: 's51_right_counter_north',
    choppingBoard2: 's51_right_board_2',
    sink: 's51_right_sink',
    counterNe: 's51_right_counter_ne',
    servingHatch: 's51_right_serving_hatch',
    dirtyPlateReturn: 's51_right_plate_return',
    counterEast: 's51_right_counter_east',
    counterSe: 's51_right_counter_se',
    crateCucumber: 's51_right_crate_cucumber',
    crateBeef: 's51_right_crate_beef',
    crateFish: 's51_right_crate_fish',
    counterSouthStep: 's51_right_counter_south_step',
    counterSouthCorner: 's51_right_counter_south_corner',
    counterSouthMid: 's51_right_counter_south_mid',
    extinguisherCounter: 's51_right_counter_extinguisher'
  },
  canalRaft: {
    plateCounter1: 's51_raft_plate_1',
    plateCounter2: 's51_raft_plate_2',
    counterNorth: 's51_raft_counter_north',
    joystick: 's51_raft_joystick',
    counterSouth: 's51_raft_counter_south',
    plateCounter3: 's51_raft_plate_3',
    counterBottom: 's51_raft_counter_bottom'
  }
} as const;

export const STORY51_RAFT_JOYSTICK_STATION_ID = STORY51_STATION_IDS.canalRaft.joystick;
export const STORY51_EXTINGUISHER_STAND_ID = STORY51_STATION_IDS.rightBank.extinguisherCounter;
export const STORY51_PLATE_RETURN_ID = STORY51_STATION_IDS.rightBank.dirtyPlateReturn;

export type Story51StationRole =
  | 'counter'
  | 'hob'
  | 'crate'
  | 'trash_bin'
  | 'chopping_board'
  | 'sink'
  | 'serving_station'
  | 'dirty_plate_return'
  | 'extinguisher_counter'
  | 'raft_joystick_console';

export interface Story51FixedStationSlotDev {
  readonly stationId: string;
  readonly surfaceId: 'leftBank' | 'rightBank';
  readonly gridCell: string;
  readonly role: Story51StationRole;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotationY: number;
  readonly spanCellsXZ: readonly [number, number];
  readonly workPointXZ: readonly [number, number];
  readonly crateIngredient?: (typeof STORY51_CRATE_INGREDIENTS)[number];
  readonly initialContainer?: {
    readonly containerId: string;
    readonly kind: 'pot' | 'pan' | 'extinguisher';
  };
}

export interface Story51RaftSpineSlotDev {
  readonly stationId: string;
  readonly surfaceId: 'raftCenterSpine';
  readonly spineRowIndex: number;
  readonly role: 'counter' | 'raft_joystick_console';
  readonly localX: number;
  readonly localY: number;
  readonly localZ: number;
  readonly rotationY: number;
  readonly spanCellsXZ: readonly [number, number];
  readonly localWorkPointsXZ: readonly [readonly [number, number], readonly [number, number]];
  readonly initialContainer?: {
    readonly containerId: string;
    readonly kind: 'plate';
  };
}

// Helper for left bank cell center: col c in 0..5 -> x = -6.65 + c * 0.7; row r in 0..7 -> z = -2.45 + r * 0.7
function leftX(col: number): number {
  return Number((-6.65 + col * STORY51_GRID_STEP_DEV).toFixed(4));
}

// Helper for right bank cell center: col c in 0..5 -> x = 3.15 + c * 0.7
function rightX(col: number): number {
  return Number((3.15 + col * STORY51_GRID_STEP_DEV).toFixed(4));
}

function rowZ(row: number): number {
  return Number((-2.45 + row * STORY51_GRID_STEP_DEV).toFixed(4));
}

export const STORY51_FIXED_STATION_SLOTS_DEV: readonly Story51FixedStationSlotDev[] = [
  // Left Bank Top Row (Row 0, facing South +Z into main bay)
  {
    stationId: STORY51_STATION_IDS.leftBank.counterNw,
    surfaceId: 'leftBank',
    gridCell: 'L0,0',
    role: 'counter',
    x: leftX(0),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterNorth1,
    surfaceId: 'leftBank',
    gridCell: 'L1,0',
    role: 'counter',
    x: leftX(1),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.hobPanNorth,
    surfaceId: 'leftBank',
    gridCell: 'L2,0',
    role: 'hob',
    x: leftX(2),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(2), rowZ(1)],
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterNorth2,
    surfaceId: 'leftBank',
    gridCell: 'L3,0',
    role: 'counter',
    x: leftX(3),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(3), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.hobPotNorth,
    surfaceId: 'leftBank',
    gridCell: 'L4,0',
    role: 'hob',
    x: leftX(4),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(4), rowZ(1)],
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterNe,
    surfaceId: 'leftBank',
    gridCell: 'L5,0',
    role: 'counter',
    x: leftX(5),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(5), rowZ(1)]
  },

  // Left Bank West Wall (Col L0, Rows 1..5, facing East +X)
  {
    stationId: STORY51_STATION_IDS.leftBank.hobPotWest,
    surfaceId: 'leftBank',
    gridCell: 'L0,1',
    role: 'hob',
    x: leftX(0),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(1),
    rotationY: Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(1)],
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterWest1,
    surfaceId: 'leftBank',
    gridCell: 'L0,2',
    role: 'counter',
    x: leftX(0),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(2),
    rotationY: Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(2)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.hobPanWest,
    surfaceId: 'leftBank',
    gridCell: 'L0,3',
    role: 'hob',
    x: leftX(0),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(3),
    rotationY: Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(3)],
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterWest2,
    surfaceId: 'leftBank',
    gridCell: 'L0,4',
    role: 'counter',
    x: leftX(0),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(4),
    rotationY: Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(4)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterSw,
    surfaceId: 'leftBank',
    gridCell: 'L0,5',
    role: 'counter',
    x: leftX(0),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(4)]
  },

  // Left Bank Row 5 Inner Peninsula Crates (facing North -Z into walkable bay)
  {
    stationId: STORY51_STATION_IDS.leftBank.crateBurgerBun,
    surfaceId: 'leftBank',
    gridCell: 'L1,5',
    role: 'crate',
    x: leftX(1),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(1), rowZ(4)],
    crateIngredient: 'burger_bun'
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.crateNori,
    surfaceId: 'leftBank',
    gridCell: 'L2,5',
    role: 'crate',
    x: leftX(2),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(2), rowZ(4)],
    crateIngredient: 'nori'
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.crateRice,
    surfaceId: 'leftBank',
    gridCell: 'L3,5',
    role: 'crate',
    x: leftX(3),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(4), rowZ(5)],
    crateIngredient: 'rice'
  },

  // Left Bank Lower L-Turn & Trash Bin (Rows 6..7)
  {
    stationId: STORY51_STATION_IDS.leftBank.counterSouthStep,
    surfaceId: 'leftBank',
    gridCell: 'L2,6',
    role: 'counter',
    x: leftX(2),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(6),
    rotationY: Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(3), rowZ(6)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterSouthCorner,
    surfaceId: 'leftBank',
    gridCell: 'L2,7',
    role: 'counter',
    x: leftX(2),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(7),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(3), rowZ(6)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.counterSouthMid,
    surfaceId: 'leftBank',
    gridCell: 'L3,7',
    role: 'counter',
    x: leftX(3),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(7),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(3), rowZ(6)]
  },
  {
    stationId: STORY51_STATION_IDS.leftBank.trashBin,
    surfaceId: 'leftBank',
    gridCell: 'L4,7',
    role: 'trash_bin',
    x: leftX(4),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(7),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [leftX(4), rowZ(6)]
  },

  // Right Bank Top Row (Row 0, facing South +Z into main bay)
  {
    stationId: STORY51_STATION_IDS.rightBank.choppingBoard1,
    surfaceId: 'rightBank',
    gridCell: 'R0,0',
    role: 'chopping_board',
    x: rightX(0),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(0), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.counterNorth,
    surfaceId: 'rightBank',
    gridCell: 'R1,0',
    role: 'counter',
    x: rightX(1),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(1), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.choppingBoard2,
    surfaceId: 'rightBank',
    gridCell: 'R2,0',
    role: 'chopping_board',
    x: rightX(2),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(2), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.sink,
    surfaceId: 'rightBank',
    gridCell: 'R3..R4,0',
    role: 'sink',
    x: Number(((rightX(3) + rightX(4)) / 2).toFixed(4)),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [2, 1],
    workPointXZ: [rightX(3), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.counterNe,
    surfaceId: 'rightBank',
    gridCell: 'R5,0',
    role: 'counter',
    x: rightX(5),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(0),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(4), rowZ(1)]
  },

  // Right Bank East Wall (Col R5, Rows 1..5, facing West -X)
  {
    stationId: STORY51_STATION_IDS.rightBank.servingHatch,
    surfaceId: 'rightBank',
    gridCell: 'R5,1..2',
    role: 'serving_station',
    x: rightX(5),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: Number(((rowZ(1) + rowZ(2)) / 2).toFixed(4)),
    rotationY: -Math.PI / 2,
    spanCellsXZ: [1, 2],
    workPointXZ: [rightX(4), rowZ(1)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.dirtyPlateReturn,
    surfaceId: 'rightBank',
    gridCell: 'R5,3',
    role: 'dirty_plate_return',
    x: rightX(5),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(3),
    rotationY: -Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(4), rowZ(3)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.counterEast,
    surfaceId: 'rightBank',
    gridCell: 'R5,4',
    role: 'counter',
    x: rightX(5),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(4),
    rotationY: -Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(4), rowZ(4)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.counterSe,
    surfaceId: 'rightBank',
    gridCell: 'R5,5',
    role: 'counter',
    x: rightX(5),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(4), rowZ(4)]
  },

  // Right Bank Row 5 Inner Peninsula Crates (facing North -Z into walkable bay)
  {
    stationId: STORY51_STATION_IDS.rightBank.crateCucumber,
    surfaceId: 'rightBank',
    gridCell: 'R2,5',
    role: 'crate',
    x: rightX(2),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(1), rowZ(5)],
    crateIngredient: 'cucumber'
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.crateBeef,
    surfaceId: 'rightBank',
    gridCell: 'R3,5',
    role: 'crate',
    x: rightX(3),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(3), rowZ(4)],
    crateIngredient: 'beef'
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.crateFish,
    surfaceId: 'rightBank',
    gridCell: 'R4,5',
    role: 'crate',
    x: rightX(4),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(5),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(4), rowZ(4)],
    crateIngredient: 'fish'
  },

  // Right Bank Lower L-Turn & Fire Extinguisher (Rows 6..7)
  {
    stationId: STORY51_STATION_IDS.rightBank.counterSouthStep,
    surfaceId: 'rightBank',
    gridCell: 'R3,6',
    role: 'counter',
    x: rightX(3),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(6),
    rotationY: -Math.PI / 2,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(2), rowZ(6)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.counterSouthCorner,
    surfaceId: 'rightBank',
    gridCell: 'R3,7',
    role: 'counter',
    x: rightX(3),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(7),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(2), rowZ(6)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.counterSouthMid,
    surfaceId: 'rightBank',
    gridCell: 'R2,7',
    role: 'counter',
    x: rightX(2),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(7),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(2), rowZ(6)]
  },
  {
    stationId: STORY51_STATION_IDS.rightBank.extinguisherCounter,
    surfaceId: 'rightBank',
    gridCell: 'R1,7',
    role: 'extinguisher_counter',
    x: rightX(1),
    y: STORY51_FLOOR_TOP_Y_DEV,
    z: rowZ(7),
    rotationY: Math.PI,
    spanCellsXZ: [1, 1],
    workPointXZ: [rightX(1), rowZ(6)],
    initialContainer: { containerId: 'extinguisher_1', kind: 'extinguisher' }
  }
] as const;

/**
 * 7-cell spine along the center of the moving raft (raft-local X = 0, Rows 1..7).
 * Spine row 1 protrudes north off the plank deck; rows 2..7 flank the west and east decks.
 */
export const STORY51_RAFT_SPINE_SLOTS_DEV: readonly Story51RaftSpineSlotDev[] = [
  {
    stationId: STORY51_STATION_IDS.canalRaft.plateCounter1,
    surfaceId: 'raftCenterSpine',
    spineRowIndex: 1,
    role: 'counter',
    localX: 0,
    localY: STORY51_RAFT_DECK_TOP_Y_DEV,
    localZ: rowZ(1),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [
      [-0.875, rowZ(2)],
      [0.875, rowZ(2)]
    ],
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  },
  {
    stationId: STORY51_STATION_IDS.canalRaft.plateCounter2,
    surfaceId: 'raftCenterSpine',
    spineRowIndex: 2,
    role: 'counter',
    localX: 0,
    localY: STORY51_RAFT_DECK_TOP_Y_DEV,
    localZ: rowZ(2),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [
      [-0.875, rowZ(2)],
      [0.875, rowZ(2)]
    ],
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  },
  {
    stationId: STORY51_STATION_IDS.canalRaft.counterNorth,
    surfaceId: 'raftCenterSpine',
    spineRowIndex: 3,
    role: 'counter',
    localX: 0,
    localY: STORY51_RAFT_DECK_TOP_Y_DEV,
    localZ: rowZ(3),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [
      [-0.875, rowZ(3)],
      [0.875, rowZ(3)]
    ]
  },
  {
    stationId: STORY51_STATION_IDS.canalRaft.joystick,
    surfaceId: 'raftCenterSpine',
    spineRowIndex: 4,
    role: 'raft_joystick_console',
    localX: 0,
    localY: STORY51_RAFT_DECK_TOP_Y_DEV,
    localZ: rowZ(4),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [
      [-0.875, rowZ(4)],
      [0.875, rowZ(4)]
    ]
  },
  {
    stationId: STORY51_STATION_IDS.canalRaft.counterSouth,
    surfaceId: 'raftCenterSpine',
    spineRowIndex: 5,
    role: 'counter',
    localX: 0,
    localY: STORY51_RAFT_DECK_TOP_Y_DEV,
    localZ: rowZ(5),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [
      [-0.875, rowZ(5)],
      [0.875, rowZ(5)]
    ]
  },
  {
    stationId: STORY51_STATION_IDS.canalRaft.plateCounter3,
    surfaceId: 'raftCenterSpine',
    spineRowIndex: 6,
    role: 'counter',
    localX: 0,
    localY: STORY51_RAFT_DECK_TOP_Y_DEV,
    localZ: rowZ(6),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [
      [-0.875, rowZ(6)],
      [0.875, rowZ(6)]
    ],
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  },
  {
    stationId: STORY51_STATION_IDS.canalRaft.counterBottom,
    surfaceId: 'raftCenterSpine',
    spineRowIndex: 7,
    role: 'counter',
    localX: 0,
    localY: STORY51_RAFT_DECK_TOP_Y_DEV,
    localZ: rowZ(7),
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [
      [-0.875, rowZ(7)],
      [0.875, rowZ(7)]
    ]
  }
] as const;

export const STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY51_STATION_IDS.rightBank.sink]: [
    STORY51_DOUBLE_SPAN_HALF_GRID_DEV,
    STORY51_STATION_HALF_GRID_DEV
  ],
  [STORY51_STATION_IDS.rightBank.servingHatch]: [
    STORY51_STATION_HALF_GRID_DEV,
    STORY51_DOUBLE_SPAN_HALF_GRID_DEV
  ]
};

export const STORY51_INITIAL_CONTAINER_IDS = [
  'pot_1',
  'pot_2',
  'pan_1',
  'pan_2',
  'plate_1',
  'plate_2',
  'plate_3',
  'extinguisher_1'
] as const;
export const STORY51_INITIAL_POT_COUNT = 2;
export const STORY51_INITIAL_PAN_COUNT = 2;
export const STORY51_INITIAL_PLATE_COUNT_OBSERVED = 3;
export const STORY51_PLATE_STACK_STATUS =
  'three separate white plates appear on raft spine rows 1, 2 and 6 at READY; whether any slot starts stacked above 1 is unverified DEV' as const;

export const STORY51_FLOOR_DRAINS_DEV = [
  { id: 's51_left_floor_drain', surfaceId: 'leftBank' as const, gridCell: 'L4,2', x: leftX(4), y: 0, z: rowZ(2) },
  { id: 's51_right_floor_drain', surfaceId: 'rightBank' as const, gridCell: 'R2,3', x: rightX(2), y: 0, z: rowZ(3) }
] as const;

export const STORY51_RAFT_CORNER_BOLLARDS_LOCAL_DEV = [
  { id: 's51_raft_bollard_nw', corner: 'nw' as const, localX: -1.19, localZ: rowZ(2) },
  { id: 's51_raft_bollard_ne', corner: 'ne' as const, localX: 1.19, localZ: rowZ(2) },
  { id: 's51_raft_bollard_sw', corner: 'sw' as const, localX: -1.19, localZ: rowZ(7) },
  { id: 's51_raft_bollard_se', corner: 'se' as const, localX: 1.19, localZ: rowZ(7) }
] as const;

export const STORY51_NON_PLAYABLE_DECOR_ANCHORS_DEV = [
  { id: 's51_decor_north_stone_bridge', role: 'visual_only_bridge', boundsXZ: STORY51_NON_WALKABLE_EXTERIOR_CUTOUTS_DEV.northArchedBridgeDecor },
  { id: 's51_decor_south_wood_bridge', role: 'visual_only_bridge', boundsXZ: STORY51_NON_WALKABLE_EXTERIOR_CUTOUTS_DEV.southRedParapetBridgeDecor },
  { id: 's51_decor_sw_cherry_tree', role: 'visual_only_tree', x: -6.3, z: 2.1 },
  { id: 's51_decor_se_spectator_bench', role: 'visual_only_prop', x: 6.3, z: 2.1 },
  { id: 's51_decor_ne_red_jars', role: 'visual_only_prop', x: 7.35, z: -1.4 }
] as const;

export interface Story51LocalSpawnPoseDev {
  readonly spawnId: string;
  readonly raftId: Story51RaftId;
  readonly deckSide: 'westDeck' | 'eastDeck';
  readonly deckRow: 2 | 6;
  readonly localX: number;
  readonly localY: number;
  readonly localZ: number;
  readonly yaw: number;
}

export interface Story51SpawnPoseDev {
  readonly spawnId: string;
  readonly raftId: Story51RaftId;
  readonly deckSide: 'westDeck' | 'eastDeck';
  readonly deckRow: 2 | 6;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

const SPAWN_NW_LOCAL: Story51LocalSpawnPoseDev = {
  spawnId: 's51_spawn_raft_nw',
  raftId: STORY51_RAFT_ID,
  deckSide: 'westDeck',
  deckRow: 2,
  localX: -0.875,
  localY: STORY51_RAFT_DECK_TOP_Y_DEV,
  localZ: rowZ(2),
  yaw: 0
};

const SPAWN_SE_LOCAL: Story51LocalSpawnPoseDev = {
  spawnId: 's51_spawn_raft_se',
  raftId: STORY51_RAFT_ID,
  deckSide: 'eastDeck',
  deckRow: 6,
  localX: 0.875,
  localY: STORY51_RAFT_DECK_TOP_Y_DEV,
  localZ: rowZ(6),
  yaw: 0
};

const SPAWN_SW_LOCAL: Story51LocalSpawnPoseDev = {
  spawnId: 's51_spawn_raft_sw',
  raftId: STORY51_RAFT_ID,
  deckSide: 'westDeck',
  deckRow: 6,
  localX: -0.875,
  localY: STORY51_RAFT_DECK_TOP_Y_DEV,
  localZ: rowZ(6),
  yaw: 0
};

const SPAWN_NE_LOCAL: Story51LocalSpawnPoseDev = {
  spawnId: 's51_spawn_raft_ne',
  raftId: STORY51_RAFT_ID,
  deckSide: 'eastDeck',
  deckRow: 2,
  localX: 0.875,
  localY: STORY51_RAFT_DECK_TOP_Y_DEV,
  localZ: rowZ(2),
  yaw: 0
};

function resolveSpawnWorld(
  local: Story51LocalSpawnPoseDev,
  raftOffsetX: number = STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX
): Story51SpawnPoseDev {
  const dx = story51ClampRaftOffsetX(raftOffsetX);
  return {
    spawnId: local.spawnId,
    raftId: local.raftId,
    deckSide: local.deckSide,
    deckRow: local.deckRow,
    x: Number((local.localX + dx).toFixed(4)),
    y: local.localY,
    z: local.localZ,
    yaw: local.yaw
  };
}

/**
 * Default actor spawn sequence [NW, SE, SW, NE]:
 * - Matches observed 1P & 2P READY? 04:00 placements for chef_1 (westDeck Row 2) and chef_2 (eastDeck Row 6)
 *   while still providing all four symmetrical corner spawns observed in 4P READY?.
 */
export const STORY51_SPAWN_POSES_LOCAL_DEV: readonly Story51LocalSpawnPoseDev[] = [
  SPAWN_NW_LOCAL,
  SPAWN_SE_LOCAL,
  SPAWN_SW_LOCAL,
  SPAWN_NE_LOCAL
] as const;

export const STORY51_SPAWN_POSES_DEV: readonly Story51SpawnPoseDev[] =
  STORY51_SPAWN_POSES_LOCAL_DEV.map((local) => resolveSpawnWorld(local));

/**
 * 4P player-color spawn order observed in READY? (RvIsi_rn8wg):
 * P1 Blue (westDeck Row 2), P2 Green (eastDeck Row 2), P3 Yellow (westDeck Row 6), P4 Red (eastDeck Row 6).
 */
export const STORY51_FOUR_PLAYER_SPAWN_POSES_LOCAL_DEV: readonly Story51LocalSpawnPoseDev[] = [
  SPAWN_NW_LOCAL,
  SPAWN_NE_LOCAL,
  SPAWN_SW_LOCAL,
  SPAWN_SE_LOCAL
] as const;

export const STORY51_FOUR_PLAYER_SPAWN_POSES_DEV: readonly Story51SpawnPoseDev[] =
  STORY51_FOUR_PLAYER_SPAWN_POSES_LOCAL_DEV.map((local) => resolveSpawnWorld(local));

export function getStory51SpawnPose(
  actorId: string,
  options?: { readonly playerCount?: number; readonly raftOffsetX?: number }
): Story51SpawnPoseDev {
  const suffix = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  const pool =
    options?.playerCount === 4
      ? STORY51_FOUR_PLAYER_SPAWN_POSES_LOCAL_DEV
      : STORY51_SPAWN_POSES_LOCAL_DEV;
  const index = Number.isFinite(suffix) ? Math.max(0, Math.floor(suffix) - 1) % pool.length : 0;
  return resolveSpawnWorld(pool[index], options?.raftOffsetX);
}

export const STORY51_SPAWN_STATUS =
  '1P (Fo61zCP2ygQ, P12ga58PnIE), 2P (FdyGVlYQI4o, l6tDPcOAHQY) and 4P (RvIsi_rn8wg) READY? 04:00 frames directly confirm both/all chefs spawn on the docked-right central raft decks rather than the outer banks; 3P subset order and exact initial yaw/sub-cell offsets remain DEV' as const;

export const STORY51_GEOMETRY_STATUS =
  'Cell topology and relative adjacency are observed from primary captures; metric scale (0.7m/cell), canal width (8 cells), plank width (1.5 cells/wing), wall/work heights, motion speeds and spawn offsets are authored DEV values' as const;

export const STORY51_SOURCE_METADATA = {
  title: 'Overcooked! 2 Story 5-1 primary level overview and gameplay captures',
  rankingsUrl: 'https://overcooked.greeny.dev/overcooked-2/story/5-1/2p',
  overviewImageUrl: 'https://overcooked.greeny.dev/assets/images/overcooked-2/story/5-1.png',
  localPreviewPackPath: 'C:/Users/eric5/AppData/Local/Temp/overcook-story51-original-reference/',
  localPreviewFrames: [
    'story51-duo-preview-1.jpg',
    'story51-duo-preview-2.jpg',
    'story51-duo-preview-3.jpg'
  ],
  videos: [
    'https://www.youtube.com/watch?v=FdyGVlYQI4o',
    'https://www.youtube.com/watch?v=P12ga58PnIE',
    'https://youtu.be/Fo61zCP2ygQ',
    'https://youtu.be/sTyqQakmurc',
    'https://youtu.be/jv-4t4DzlAE',
    'https://youtu.be/l6tDPcOAHQY',
    'https://youtu.be/I2yg-bLXH0g',
    'https://youtu.be/3gGwf1bZCaQ',
    'https://youtu.be/RvIsi_rn8wg'
  ],
  checkedTimestamps: [
    { source: 'C:/Users/eric5/AppData/Local/Temp/overcook-story51-original-reference/story51-duo-preview-1.jpg', inGameTimer: '04:00 (READY?)', note: '2P FdyGVlYQI4o opening frame (score 0): docked-right raft, NW & SE spawns, 4 hobs (2 pots/2 pans), 6 crates, 3 spine plates, row 4 joystick, sink, hatch, purple return, extinguisher' },
    { source: 'C:/Users/eric5/AppData/Local/Temp/overcook-story51-original-reference/story51-duo-preview-2.jpg', inGameTimer: '01:24', note: '2P FdyGVlYQI4o mid-round frame (score 447, TIP x 4): centered raft with active <^v> joystick prompt; 5 simultaneous orders confirm Fish Sushi, Cucumber Sushi, Basic Burger, Mixed Sushi' },
    { source: 'C:/Users/eric5/AppData/Local/Temp/overcook-story51-original-reference/story51-duo-preview-3.jpg', inGameTimer: '00:00 (TIME\'S UP!)', note: '2P FdyGVlYQI4o end frame (score 1011, TIP x 4): docked-right raft and Fish/Cucumber Sushi orders' },
    { source: 'https://overcooked.greeny.dev/assets/images/overcooked-2/story/5-1.png', inGameTimer: null, note: 'Clean full overhead map (no HUD)' },
    { source: 'https://www.youtube.com/watch?v=P12ga58PnIE', inGameTimer: '04:00 (READY?) & 02:05', note: '1P solo reference stills: READY? 04:00 spawns [NW, SE]; 02:05 frame (score 451) shows fish sushi, basic burger, mixed sushi, dirty plate stack' },
    { source: 'https://youtu.be/Fo61zCP2ygQ', inGameTimer: '04:00 (READY?)', note: '1P preview frame: docked-right raft spawns [NW, SE]' },
    { source: 'https://youtu.be/sTyqQakmurc', inGameTimer: '01:34', note: '1P mid-round (score 828, Mixed Sushi + Basic Burger), raft centered in canal' },
    { source: 'https://youtu.be/jv-4t4DzlAE', inGameTimer: '02:26', note: '1P mid-round (score 460, Fish Sushi + Mixed Sushi), joystick active prompt on spine row 4' },
    { source: 'https://youtu.be/l6tDPcOAHQY', inGameTimer: '04:00 (READY?)', note: '2P preview frame: docked-right raft spawns [NW, SE]' },
    { source: 'https://youtu.be/I2yg-bLXH0g', inGameTimer: '02:26', note: '2P mid-round (score 756, Cucumber Sushi + Basic Burger), raft docked left' },
    { source: 'https://youtu.be/3gGwf1bZCaQ', inGameTimer: '01:39', note: '2P mid-round (score 1400, Mixed Sushi + Cucumber Sushi)' },
    { source: 'https://youtu.be/RvIsi_rn8wg', inGameTimer: '04:00 (READY?)', note: '4P preview frame: all 4 raft corner spawns [NW, NE, SW, SE]' }
  ],
  unverified: [
    'Exact YouTube playback timestamps (mm:ss) were not scrubbed; checked frames cite displayed in-game round timer values from downloaded preview thumbnails.',
    'Exact world unit scale per grid cell (0.7m authored DEV).',
    'Canal water span width vs fixed 6x8 bank width ratio and raft plank deck overhang width (1.5 cells per deck wing DEV).',
    'Joystick control scheme (hold vs toggle, raft horizontal velocity, accel/decel, dock bumper/snap damping, carry/interrupt behavior on raft start).',
    '3P opening spawn subset assignment and sub-cell spawn offsets/yaws.',
    'Star score cutoffs, initial order queue sequence, clean plate stack counts/return delay, chopping/washing/cooking/burn timings and water throw rules.'
  ],
  videoReferences: [
    { mode: '2p', url: 'https://www.youtube.com/watch?v=FdyGVlYQI4o', note: 'Contract 2P reference: READY? 04:00 docked-right spawns [NW, SE]' },
    { mode: '1p', url: 'https://www.youtube.com/watch?v=P12ga58PnIE', note: 'Contract 1P reference: READY? 04:00 spawns [NW, SE] and 02:05 3-ticket frame' },
    { mode: '1p', url: 'https://youtu.be/Fo61zCP2ygQ', note: 'Opening READY? 04:00 frame (score 0), docked-right raft spawns [NW, SE]' },
    { mode: '1p', url: 'https://youtu.be/sTyqQakmurc', note: 'Mid-round 01:34 (score 828, Mixed Sushi + Basic Burger), raft centered in canal' },
    { mode: '1p', url: 'https://youtu.be/jv-4t4DzlAE', note: 'Mid-round 02:26 (score 460, Fish Sushi + Mixed Sushi), joystick active prompt on spine row 4' },
    { mode: '2p', url: 'https://youtu.be/l6tDPcOAHQY', note: 'Opening READY? 04:00 frame (score 0), docked-right raft 2P spawns [NW, SE]' },
    { mode: '2p', url: 'https://youtu.be/I2yg-bLXH0g', note: 'Mid-round 02:26 (score 756, Cucumber Sushi + Basic Burger), raft docked against left bank' },
    { mode: '2p', url: 'https://youtu.be/3gGwf1bZCaQ', note: 'Mid-round 01:39 (score 1400, Mixed Sushi + Cucumber Sushi)' },
    { mode: '4p', url: 'https://youtu.be/RvIsi_rn8wg', note: 'Opening READY? 04:00 frame (score 0), all 4 raft corner spawns [NW, NE, SW, SE]' }
  ],
  roundDurationObservedSeconds: STORY51_OBSERVED_ROUND_DURATION_SECONDS,
  observedRecipes: STORY51_OBSERVED_RECIPE_IDS,
  crateIngredients: STORY51_CRATE_INGREDIENTS,
  starThresholdStatus: STORY51_STAR_THRESHOLD_STATUS,
  spawnStatus: STORY51_SPAWN_STATUS,
  geometryStatus: STORY51_GEOMETRY_STATUS,
  unmeasuredAspects: [
    'Exact YouTube playback timestamps (mm:ss) were not scrubbed; checked frames cite displayed in-game round timer values from downloaded preview thumbnails.',
    'Exact world unit scale per grid cell (0.7m authored DEV).',
    'Canal water span width vs fixed 6x8 bank width ratio and raft plank deck overhang width (1.5 cells per deck wing DEV).',
    'Joystick control scheme (hold vs toggle, raft horizontal velocity, accel/decel, dock bumper/snap damping, carry/interrupt behavior on raft start).',
    '3P opening spawn subset assignment and sub-cell spawn offsets/yaws.',
    'Star score cutoffs, initial order queue sequence, clean plate stack counts/return delay, chopping/washing/cooking/burn timings and water throw rules.'
  ]
} as const;
