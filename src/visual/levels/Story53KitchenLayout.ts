/**
 * Story 5-3 (Mine Moving-Platform Burrito Kitchen) playable layout contract & source-grounded map.
 * Metric scale (0.7m/cell DEV), pit clearance bounds, 2D elevator speed/accel, sub-cell spawns,
 * work heights and timings are authored DEV values unless explicitly tagged as primary observations
 * from 2P leaderboards (overcooked.greeny.dev/overcooked-2/story/5-3/2p) and YouTube stills.
 */

export const STORY53_COURSE_ID = 'course_story_5_3_kitchen' as const;
export const STORY53_COURSE_TITLE_KO = '스토리 5-3 · 광산 승강 플랫폼 주방' as const;
export const STORY53_LEVEL_KEY = 'story-5-3' as const;

export const STORY53_GRID_STEP_DEV = 0.7;
export const STORY53_STATION_HALF_GRID_DEV = 0.35;
export const STORY53_DOUBLE_SPAN_HALF_GRID_DEV = 0.7;
export const STORY53_STATION_MODEL_TARGET_XZ_DEV = STORY53_GRID_STEP_DEV;
export const STORY53_FLOOR_TOP_Y_DEV = 0;
export const STORY53_PLATFORM_DECK_TOP_Y_DEV = 0;

export const STORY53_OBSERVED_ROUND_DURATION_SECONDS = 240;
export const STORY53_DURATION_SECONDS_DEV = STORY53_OBSERVED_ROUND_DURATION_SECONDS;
export const STORY53_ROUND_DURATION_SECONDS_DEV = STORY53_OBSERVED_ROUND_DURATION_SECONDS;

export const STORY53_STAR_THRESHOLDS_2P_OBSERVED = {
  oneStar: 280,
  twoStar: 360,
  threeStar: 480,
  fourStar: 1050
} as const;

export const STORY53_STAR_THRESHOLDS_4P_OBSERVED = {
  oneStar: 300,
  twoStar: 360,
  threeStar: 500,
  fourStar: 900
} as const;

export const STORY53_STAR_THRESHOLDS_OBSERVED = STORY53_STAR_THRESHOLDS_2P_OBSERVED;
export const STORY53_STAR_THRESHOLD_STATUS =
  '2P star cutoffs (280 / 360 / 480 / 1050) are directly legible on end summary stills (bCfw48aJAnw maxresdefault/sd3); 4P cutoffs (300 / 360 / 500 / 900) are legible on 2a90VXdQwXg_sd3; 1P/3P cutoffs unverified' as const;

export const STORY53_OBSERVED_RECIPE_IDS = [
  'base.burrito.chicken',
  'base.burrito.mushroom',
  'base.burrito.beef'
] as const;

export const STORY53_RECIPE_IDS = STORY53_OBSERVED_RECIPE_IDS;

export const STORY53_INITIAL_ORDER_RECIPE_IDS_DEV = [
  'base.burrito.chicken',
  'base.burrito.mushroom'
] as const;

export const STORY53_RECIPE_STATUS =
  'All three base burrito recipes (chicken, mushroom, beef) are directly confirmed across 2P gameplay HUDs (zyVjvG-oepA @ 01:25, mF4XvOM7pXo @ 02:26, bCfw48aJAnw @ 03:53, Rrw0jXmYDkQ @ 02:35). Opening order tickets vary across seeds ([chicken, mushroom] in 2a90VXdQwXg @ 03:59 vs [beef, chicken] in bCfw48aJAnw @ 03:53).' as const;

export const STORY53_OBSERVED_CRATE_INGREDIENTS = [
  'tortilla',
  'mushroom',
  'chicken',
  'beef',
  'rice'
] as const;

export const STORY53_CRATE_INGREDIENTS = STORY53_OBSERVED_CRATE_INGREDIENTS;

export const STORY53_CRATE_INGREDIENT_STATUS =
  'All five West-wall ingredient crates at odd rows (Row 1 tortilla, Row 3 mushroom, Row 5 chicken, Row 7 beef, Row 9 rice) are directly legible on greeny_5_3.png and 1280x720 2P captures' as const;

export type Story53SurfaceId =
  | 'outerCounterRing'
  | 'mineChasmAbyss'
  | 'elevatorPlatform'
  | 'platformNorthDeck'
  | 'platformSouthDeck'
  | 'platformWestDeck'
  | 'platformEastDeck'
  | 'platformCenterIsland';

export const STORY53_SURFACE_IDS = {
  outerCounterRing: 'outerCounterRing',
  mineChasmAbyss: 'mineChasmAbyss',
  elevatorPlatform: 'elevatorPlatform',
  platformNorthDeck: 'platformNorthDeck',
  platformSouthDeck: 'platformSouthDeck',
  platformWestDeck: 'platformWestDeck',
  platformEastDeck: 'platformEastDeck',
  platformCenterIsland: 'platformCenterIsland'
} as const satisfies Readonly<Record<Story53SurfaceId, Story53SurfaceId>>;

export type Story53PlatformId = 'mineElevatorPlatform';
export const STORY53_PLATFORM_ID: Story53PlatformId = 'mineElevatorPlatform';

export interface Story53RectDev {
  readonly id: string;
  readonly surfaceId: Story53SurfaceId;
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
  surfaceId: Story53SurfaceId,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  y: number = STORY53_FLOOR_TOP_Y_DEV
): Story53RectDev {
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

function pointInRect(
  rect: Pick<Story53RectDev, 'minX' | 'maxX' | 'minZ' | 'maxZ'>,
  x: number,
  z: number
): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

/**
 * Global coordinate frame centered on the 17 x 11 outer counter perimeter:
 * - Columns c in 0..16: x = (c - 8) * 0.7 -> [-5.6 .. +5.6] (outer bounds [-5.95, +5.95])
 * - Rows r in 0..10: z = (r - 5) * 0.7 -> [-3.5 .. +3.5] (outer bounds [-3.85, +3.85])
 * - Interior mine chasm spans 15 x 9 cells: x in [-5.25, +5.25], z in [-3.15, +3.15]
 * - Exterior of perimeter ring has NO walkable floor (mine tracks W/S, cave wall N, dining pit E).
 */
export function story53ColX(col: number): number {
  return Number(((col - 8) * STORY53_GRID_STEP_DEV).toFixed(4));
}

export function story53RowZ(row: number): number {
  return Number(((row - 5) * STORY53_GRID_STEP_DEV).toFixed(4));
}

export const STORY53_OFF_FLOOR_HAZARD = 'abyss' as const;

export const STORY53_ROOM_BOUNDS_DEV = {
  minX: -5.95,
  maxX: 5.95,
  minZ: -3.85,
  maxZ: 3.85
} as const;

export const STORY53_MOVEMENT_BOUNDS_DEV = {
  minX: -5.25,
  maxX: 5.25,
  minZ: -3.15,
  maxZ: 3.15
} as const;

export const STORY53_THROW_BOUNDS_DEV = {
  minX: -4.9,
  maxX: 4.9,
  minZ: -2.8,
  maxZ: 2.8
} as const;

export const STORY53_VIEW_BOUNDS_DEV = {
  minX: -7.2,
  maxX: 7.2,
  minY: -2.0,
  maxY: 4.0,
  minZ: -5.0,
  maxZ: 5.0
} as const;

export const STORY53_CHASM_BOUNDS_DEV = makeRect(
  's53_mine_chasm_interior_bounds',
  'mineChasmAbyss',
  -5.25,
  5.25,
  -3.15,
  3.15
);

export const STORY53_FIXED_WALKABLE_RECTS_DEV: readonly Story53RectDev[] = [] as const;

/**
 * Suspended 2D moving elevator platform (platform-local origin = platform center):
 * - Total outer deck spans 6 x 5 DEV cells (width 4.2m, depth 3.5m): localX in [-2.1, +2.1], localZ in [-1.75, +1.75]
 * - Central 3 x 2 dark-wood counter island (width 2.1m, depth 1.4m): localX in [-1.05, +1.05], localZ in [-0.7, +0.7]
 * - Surrounding continuous 1.5-cell (1.05m DEV) walkable walkway rings the island on N/S/W/E sides.
 */
export const STORY53_PLATFORM_LOCAL_WALKABLE_RECTS_DEV = {
  northDeck: makeRect(
    's53_platform_local_north_deck',
    'platformNorthDeck',
    -2.1,
    2.1,
    -1.75,
    -0.7,
    STORY53_PLATFORM_DECK_TOP_Y_DEV
  ),
  southDeck: makeRect(
    's53_platform_local_south_deck',
    'platformSouthDeck',
    -2.1,
    2.1,
    0.7,
    1.75,
    STORY53_PLATFORM_DECK_TOP_Y_DEV
  ),
  westDeck: makeRect(
    's53_platform_local_west_deck',
    'platformWestDeck',
    -2.1,
    -1.05,
    -1.75,
    1.75,
    STORY53_PLATFORM_DECK_TOP_Y_DEV
  ),
  eastDeck: makeRect(
    's53_platform_local_east_deck',
    'platformEastDeck',
    1.05,
    2.1,
    -1.75,
    1.75,
    STORY53_PLATFORM_DECK_TOP_Y_DEV
  )
} as const;

export const STORY53_PLATFORM_LOCAL_ISLAND_BLOCKER_DEV = makeRect(
  's53_platform_local_island_blocker',
  'platformCenterIsland',
  -1.05,
  1.05,
  -0.7,
  0.7,
  STORY53_PLATFORM_DECK_TOP_Y_DEV
);

export const STORY53_PLATFORM_LOCAL_OVERALL_BOUNDS_DEV = makeRect(
  's53_platform_local_overall_bounds',
  'elevatorPlatform',
  -2.1,
  2.1,
  -1.75,
  1.75,
  STORY53_PLATFORM_DECK_TOP_Y_DEV
);

export interface Story53PlatformOffsetDev {
  readonly x: number;
  readonly z: number;
}

export const STORY53_PLATFORM_DOCKED_OFFSETS_DEV = {
  center: { x: 0, z: 0 },
  westNorthCorner: { x: -3.15, z: -1.4 },
  westSouthCorner: { x: -3.15, z: 1.4 },
  eastNorthCorner: { x: 3.15, z: -1.4 },
  eastSouthCorner: { x: 3.15, z: 1.4 }
} as const;

export const STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV = {
  minOffsetX: -3.15,
  maxOffsetX: 3.15,
  minOffsetZ: -1.4,
  maxOffsetZ: 1.4,
  initialOffsetX: 0,
  initialOffsetZ: 0,
  fixedY: STORY53_PLATFORM_DECK_TOP_Y_DEV
} as const;

export const STORY53_PLATFORM_CONTROL_POLICY_DEV = {
  platformId: STORY53_PLATFORM_ID,
  axes: ['x', 'z'] as const,
  controllerStationId: 's53_platform_joystick',
  initialOffsetDev: STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center,
  minOffsetXDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.minOffsetX,
  maxOffsetXDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.maxOffsetX,
  minOffsetZDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.minOffsetZ,
  maxOffsetZDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.maxOffsetZ,
  moveSpeedUnitsPerSecDev: 2.1,
  interactionRuleStatus:
    'Observed across all 2P captures: interacting with the south-center island joystick drives 2D (North/South/West/East) platform motion across the 15x9 chasm until bumping the outer counter ring; green corner corner-plate indicator lights appear while steering. Note: greeny_5_3.png overview shows a slight west bias vs centered 03:59 opening still (2a90VXdQwXg); exact initial start offset, speed and damping remain DEV.'
} as const;

export function story53ClampPlatformOffset(
  offset: Partial<Story53PlatformOffsetDev> | null | undefined
): Story53PlatformOffsetDev {
  const rawX = offset?.x;
  const rawZ = offset?.z;
  const x =
    typeof rawX === 'number' && Number.isFinite(rawX)
      ? Math.max(
          STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.minOffsetX,
          Math.min(STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.maxOffsetX, Number(rawX.toFixed(4)))
        )
      : STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.initialOffsetX;
  const z =
    typeof rawZ === 'number' && Number.isFinite(rawZ)
      ? Math.max(
          STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.minOffsetZ,
          Math.min(STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.maxOffsetZ, Number(rawZ.toFixed(4)))
        )
      : STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.initialOffsetZ;
  return { x, z };
}

export function story53PlatformFloorRectsAt(
  offset: Story53PlatformOffsetDev = STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center
): readonly [Story53RectDev, Story53RectDev, Story53RectDev, Story53RectDev] {
  const { x: dx, z: dz } = story53ClampPlatformOffset(offset);
  const { northDeck, southDeck, westDeck, eastDeck } = STORY53_PLATFORM_LOCAL_WALKABLE_RECTS_DEV;
  return [
    makeRect('s53_platform_world_north_deck', 'platformNorthDeck', northDeck.minX + dx, northDeck.maxX + dx, northDeck.minZ + dz, northDeck.maxZ + dz, northDeck.y),
    makeRect('s53_platform_world_south_deck', 'platformSouthDeck', southDeck.minX + dx, southDeck.maxX + dx, southDeck.minZ + dz, southDeck.maxZ + dz, southDeck.y),
    makeRect('s53_platform_world_west_deck', 'platformWestDeck', westDeck.minX + dx, westDeck.maxX + dx, westDeck.minZ + dz, westDeck.maxZ + dz, westDeck.y),
    makeRect('s53_platform_world_east_deck', 'platformEastDeck', eastDeck.minX + dx, eastDeck.maxX + dx, eastDeck.minZ + dz, eastDeck.maxZ + dz, eastDeck.y)
  ];
}

export function story53PlatformIslandRectAt(
  offset: Story53PlatformOffsetDev = STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center
): Story53RectDev {
  const { x: dx, z: dz } = story53ClampPlatformOffset(offset);
  const s = STORY53_PLATFORM_LOCAL_ISLAND_BLOCKER_DEV;
  return makeRect(
    's53_platform_world_island_blocker',
    'platformCenterIsland',
    s.minX + dx,
    s.maxX + dx,
    s.minZ + dz,
    s.maxZ + dz,
    s.y
  );
}

/**
 * Initial world walkable rectangles on the suspended platform at center offset (0, 0).
 * Notice the chasm spans [-5.25, +5.25] x [-3.15, +3.15]; runtime 2D platform translation is required
 * for chefs on the platform walkways to dock against the perimeter counter ring.
 */
export const STORY53_FLOOR_RECTS_DEV: readonly Story53RectDev[] = story53PlatformFloorRectsAt(
  STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center
);

export const STORY53_MOVING_SURFACES_DEV = [
  {
    surfaceId: STORY53_SURFACE_IDS.elevatorPlatform,
    platformId: STORY53_PLATFORM_ID,
    controllerStationId: 's53_platform_joystick',
    motionKind: 'player_steered_2d_elevator_platform' as const,
    axes: ['x', 'z'] as const,
    minOffsetXDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.minOffsetX,
    maxOffsetXDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.maxOffsetX,
    minOffsetZDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.minOffsetZ,
    maxOffsetZDev: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.maxOffsetZ,
    initialOffsetDev: STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center,
    localWalkableRectsDev: STORY53_PLATFORM_LOCAL_WALKABLE_RECTS_DEV,
    localIslandBlockerDev: STORY53_PLATFORM_LOCAL_ISLAND_BLOCKER_DEV,
    status: STORY53_PLATFORM_CONTROL_POLICY_DEV.interactionRuleStatus
  }
] as const;

export function isStory53PointWalkable(
  x: number,
  z: number,
  platformOffset: Story53PlatformOffsetDev = STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center
): boolean {
  const island = story53PlatformIslandRectAt(platformOffset);
  if (pointInRect(island, x, z)) {
    return false;
  }
  return story53PlatformFloorRectsAt(platformOffset).some((rect) => pointInRect(rect, x, z));
}

export function isStory53PointInAbyssHazard(
  x: number,
  z: number,
  platformOffset: Story53PlatformOffsetDev = STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center
): boolean {
  if (!pointInRect(STORY53_CHASM_BOUNDS_DEV, x, z)) {
    return false;
  }
  const island = story53PlatformIslandRectAt(platformOffset);
  if (pointInRect(island, x, z)) {
    return false;
  }
  return !story53PlatformFloorRectsAt(platformOffset).some((rect) => pointInRect(rect, x, z));
}

export const STORY53_STATION_IDS = {
  northWall: {
    nwCornerCounter: 's53_north_nw_corner_counter',
    plate1Counter: 's53_north_plate_1',
    counterWest: 's53_north_counter_west',
    sink: 's53_north_sink',
    counterMid1: 's53_north_counter_mid_1',
    counterMid2: 's53_north_counter_mid_2',
    counterMid3: 's53_north_counter_mid_3',
    choppingBoard1: 's53_north_board_1',
    counterMid4: 's53_north_counter_mid_4',
    choppingBoard2: 's53_north_board_2',
    counterMid5: 's53_north_counter_mid_5',
    choppingBoard3: 's53_north_board_3',
    counterEast1: 's53_north_counter_east_1',
    counterEast2: 's53_north_counter_east_2',
    plate2Counter: 's53_north_plate_2',
    neCornerCounter: 's53_north_ne_corner_counter'
  },
  westWall: {
    crateTortilla: 's53_west_crate_tortilla',
    counter1: 's53_west_counter_1',
    crateMushroom: 's53_west_crate_mushroom',
    counter2: 's53_west_counter_2',
    crateChicken: 's53_west_crate_chicken',
    counter3: 's53_west_counter_3',
    crateBeef: 's53_west_crate_beef',
    counter4: 's53_west_counter_4',
    crateRice: 's53_west_crate_rice'
  },
  southWall: {
    swCornerCounter: 's53_south_sw_corner_counter',
    plate3Counter: 's53_south_plate_3',
    counterWest: 's53_south_counter_west',
    hobPot1: 's53_south_hob_pot_1',
    counterPot1To2: 's53_south_counter_pot_1_2',
    hobPot2: 's53_south_hob_pot_2',
    counterPot2To3: 's53_south_counter_pot_2_3',
    hobPot3: 's53_south_hob_pot_3',
    counterMid1: 's53_south_counter_mid_1',
    counterMid2: 's53_south_counter_mid_2',
    hobPan1: 's53_south_hob_pan_1',
    counterPan1To2: 's53_south_counter_pan_1_2',
    hobPan2: 's53_south_hob_pan_2',
    counterPan2To3: 's53_south_counter_pan_2_3',
    hobPan3: 's53_south_hob_pan_3',
    plate4Counter: 's53_south_plate_4',
    seCornerCounter: 's53_south_se_corner_counter'
  },
  eastWall: {
    counterNorth1: 's53_east_counter_north_1',
    counterNorth2: 's53_east_counter_north_2',
    trashBin: 's53_east_trash_bin',
    counterNorth3: 's53_east_counter_north_3',
    servingHatch: 's53_east_serving_hatch',
    counterSouth: 's53_east_counter_south',
    dirtyPlateReturn: 's53_east_plate_return',
    extinguisherCounter: 's53_east_extinguisher_counter'
  },
  platformIsland: {
    counterNw: 's53_platform_island_nw',
    counterN: 's53_platform_island_n',
    counterNe: 's53_platform_island_ne',
    counterSw: 's53_platform_island_sw',
    joystick: 's53_platform_joystick',
    counterSe: 's53_platform_island_se'
  }
} as const;

export const STORY53_PLATFORM_JOYSTICK_STATION_ID = STORY53_STATION_IDS.platformIsland.joystick;
export const STORY53_SERVING_STATION_ID = STORY53_STATION_IDS.eastWall.servingHatch;
export const STORY53_SINK_ID = STORY53_STATION_IDS.northWall.sink;
export const STORY53_PLATE_RETURN_ID = STORY53_STATION_IDS.eastWall.dirtyPlateReturn;
export const STORY53_TRASH_ID = STORY53_STATION_IDS.eastWall.trashBin;
export const STORY53_EXTINGUISHER_STAND_ID = STORY53_STATION_IDS.eastWall.extinguisherCounter;

export const STORY53_POT_HOB_IDS = [
  STORY53_STATION_IDS.southWall.hobPot1,
  STORY53_STATION_IDS.southWall.hobPot2,
  STORY53_STATION_IDS.southWall.hobPot3
] as const;

export const STORY53_PAN_HOB_IDS = [
  STORY53_STATION_IDS.southWall.hobPan1,
  STORY53_STATION_IDS.southWall.hobPan2,
  STORY53_STATION_IDS.southWall.hobPan3
] as const;

export const STORY53_BOARD_IDS = [
  STORY53_STATION_IDS.northWall.choppingBoard1,
  STORY53_STATION_IDS.northWall.choppingBoard2,
  STORY53_STATION_IDS.northWall.choppingBoard3
] as const;

export type Story53StationRole =
  | 'counter'
  | 'sink'
  | 'chopping_board'
  | 'crate'
  | 'hob'
  | 'trash_bin'
  | 'serving_station'
  | 'dirty_plate_return'
  | 'extinguisher_counter'
  | 'platform_joystick_console';

export interface Story53FixedStationSlotDev {
  readonly stationId: string;
  readonly wall: 'northWall' | 'westWall' | 'southWall' | 'eastWall';
  readonly gridCell: string;
  readonly role: Story53StationRole;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotationY: number;
  readonly spanCellsXZ: readonly [number, number];
  /** World XZ on the inner chasm perimeter reached when the elevator platform docks against this wall. */
  readonly workPointXZ: readonly [number, number];
  readonly crateIngredient?: (typeof STORY53_OBSERVED_CRATE_INGREDIENTS)[number];
  readonly initialContainer?: {
    readonly containerId: string;
    readonly kind: 'plate' | 'pot' | 'pan' | 'extinguisher';
  };
}

export interface Story53PlatformIslandSlotDev {
  readonly stationId: string;
  readonly surfaceId: 'platformCenterIsland';
  readonly islandColRow: string;
  readonly role: 'counter' | 'platform_joystick_console';
  readonly localX: number;
  readonly localY: number;
  readonly localZ: number;
  readonly rotationY: number;
  readonly spanCellsXZ: readonly [number, number];
  readonly localWorkPointsXZ: readonly [number, number][];
}

function wallSlot(
  stationId: string,
  wall: Story53FixedStationSlotDev['wall'],
  gridCell: string,
  role: Story53StationRole,
  col: number,
  row: number,
  rotationY: number,
  workCol: number,
  workRow: number,
  options?: {
    readonly spanCellsXZ?: readonly [number, number];
    readonly crateIngredient?: Story53FixedStationSlotDev['crateIngredient'];
    readonly initialContainer?: Story53FixedStationSlotDev['initialContainer'];
  }
): Story53FixedStationSlotDev {
  return {
    stationId,
    wall,
    gridCell,
    role,
    x: story53ColX(col),
    y: STORY53_FLOOR_TOP_Y_DEV,
    z: story53RowZ(row),
    rotationY,
    spanCellsXZ: options?.spanCellsXZ ?? [1, 1],
    workPointXZ: [story53ColX(workCol), story53RowZ(workRow)],
    ...(options?.crateIngredient ? { crateIngredient: options.crateIngredient } : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

export const STORY53_FIXED_STATION_SLOTS_DEV: readonly Story53FixedStationSlotDev[] = [
  // North Perimeter Wall (Row 0, Cols 0..16, facing South +Z into chasm)
  wallSlot(STORY53_STATION_IDS.northWall.nwCornerCounter, 'northWall', '0,0', 'counter', 0, 0, 0, 1, 1),
  wallSlot(STORY53_STATION_IDS.northWall.plate1Counter, 'northWall', '1,0', 'counter', 1, 0, 0, 1, 1, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  wallSlot(STORY53_STATION_IDS.northWall.counterWest, 'northWall', '2,0', 'counter', 2, 0, 0, 2, 1),
  wallSlot(STORY53_STATION_IDS.northWall.sink, 'northWall', '3..4,0', 'sink', 3.5, 0, 0, 3, 1, {
    spanCellsXZ: [2, 1]
  }),
  wallSlot(STORY53_STATION_IDS.northWall.counterMid1, 'northWall', '5,0', 'counter', 5, 0, 0, 5, 1),
  wallSlot(STORY53_STATION_IDS.northWall.counterMid2, 'northWall', '6,0', 'counter', 6, 0, 0, 6, 1),
  wallSlot(STORY53_STATION_IDS.northWall.counterMid3, 'northWall', '7,0', 'counter', 7, 0, 0, 7, 1),
  wallSlot(STORY53_STATION_IDS.northWall.choppingBoard1, 'northWall', '8,0', 'chopping_board', 8, 0, 0, 8, 1),
  wallSlot(STORY53_STATION_IDS.northWall.counterMid4, 'northWall', '9,0', 'counter', 9, 0, 0, 9, 1),
  wallSlot(STORY53_STATION_IDS.northWall.choppingBoard2, 'northWall', '10,0', 'chopping_board', 10, 0, 0, 10, 1),
  wallSlot(STORY53_STATION_IDS.northWall.counterMid5, 'northWall', '11,0', 'counter', 11, 0, 0, 11, 1),
  wallSlot(STORY53_STATION_IDS.northWall.choppingBoard3, 'northWall', '12,0', 'chopping_board', 12, 0, 0, 12, 1),
  wallSlot(STORY53_STATION_IDS.northWall.counterEast1, 'northWall', '13,0', 'counter', 13, 0, 0, 13, 1),
  wallSlot(STORY53_STATION_IDS.northWall.counterEast2, 'northWall', '14,0', 'counter', 14, 0, 0, 14, 1),
  wallSlot(STORY53_STATION_IDS.northWall.plate2Counter, 'northWall', '15,0', 'counter', 15, 0, 0, 15, 1, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  wallSlot(STORY53_STATION_IDS.northWall.neCornerCounter, 'northWall', '16,0', 'counter', 16, 0, 0, 15, 1),

  // West Perimeter Wall (Col 0, Rows 1..9, facing East +X into chasm)
  wallSlot(STORY53_STATION_IDS.westWall.crateTortilla, 'westWall', '0,1', 'crate', 0, 1, Math.PI / 2, 1, 1, {
    crateIngredient: 'tortilla'
  }),
  wallSlot(STORY53_STATION_IDS.westWall.counter1, 'westWall', '0,2', 'counter', 0, 2, Math.PI / 2, 1, 2),
  wallSlot(STORY53_STATION_IDS.westWall.crateMushroom, 'westWall', '0,3', 'crate', 0, 3, Math.PI / 2, 1, 3, {
    crateIngredient: 'mushroom'
  }),
  wallSlot(STORY53_STATION_IDS.westWall.counter2, 'westWall', '0,4', 'counter', 0, 4, Math.PI / 2, 1, 4),
  wallSlot(STORY53_STATION_IDS.westWall.crateChicken, 'westWall', '0,5', 'crate', 0, 5, Math.PI / 2, 1, 5, {
    crateIngredient: 'chicken'
  }),
  wallSlot(STORY53_STATION_IDS.westWall.counter3, 'westWall', '0,6', 'counter', 0, 6, Math.PI / 2, 1, 6),
  wallSlot(STORY53_STATION_IDS.westWall.crateBeef, 'westWall', '0,7', 'crate', 0, 7, Math.PI / 2, 1, 7, {
    crateIngredient: 'beef'
  }),
  wallSlot(STORY53_STATION_IDS.westWall.counter4, 'westWall', '0,8', 'counter', 0, 8, Math.PI / 2, 1, 8),
  wallSlot(STORY53_STATION_IDS.westWall.crateRice, 'westWall', '0,9', 'crate', 0, 9, Math.PI / 2, 1, 9, {
    crateIngredient: 'rice'
  }),

  // South Perimeter Wall (Row 10, Cols 0..16, facing North -Z into chasm)
  wallSlot(STORY53_STATION_IDS.southWall.swCornerCounter, 'southWall', '0,10', 'counter', 0, 10, Math.PI, 1, 9),
  wallSlot(STORY53_STATION_IDS.southWall.plate3Counter, 'southWall', '1,10', 'counter', 1, 10, Math.PI, 1, 9, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.counterWest, 'southWall', '2,10', 'counter', 2, 10, Math.PI, 2, 9),
  wallSlot(STORY53_STATION_IDS.southWall.hobPot1, 'southWall', '3,10', 'hob', 3, 10, Math.PI, 3, 9, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.counterPot1To2, 'southWall', '4,10', 'counter', 4, 10, Math.PI, 4, 9),
  wallSlot(STORY53_STATION_IDS.southWall.hobPot2, 'southWall', '5,10', 'hob', 5, 10, Math.PI, 5, 9, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.counterPot2To3, 'southWall', '6,10', 'counter', 6, 10, Math.PI, 6, 9),
  wallSlot(STORY53_STATION_IDS.southWall.hobPot3, 'southWall', '7,10', 'hob', 7, 10, Math.PI, 7, 9, {
    initialContainer: { containerId: 'pot_3', kind: 'pot' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.counterMid1, 'southWall', '8,10', 'counter', 8, 10, Math.PI, 8, 9),
  wallSlot(STORY53_STATION_IDS.southWall.counterMid2, 'southWall', '9,10', 'counter', 9, 10, Math.PI, 9, 9),
  wallSlot(STORY53_STATION_IDS.southWall.hobPan1, 'southWall', '10,10', 'hob', 10, 10, Math.PI, 10, 9, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.counterPan1To2, 'southWall', '11,10', 'counter', 11, 10, Math.PI, 11, 9),
  wallSlot(STORY53_STATION_IDS.southWall.hobPan2, 'southWall', '12,10', 'hob', 12, 10, Math.PI, 12, 9, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.counterPan2To3, 'southWall', '13,10', 'counter', 13, 10, Math.PI, 13, 9),
  wallSlot(STORY53_STATION_IDS.southWall.hobPan3, 'southWall', '14,10', 'hob', 14, 10, Math.PI, 14, 9, {
    initialContainer: { containerId: 'pan_3', kind: 'pan' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.plate4Counter, 'southWall', '15,10', 'counter', 15, 10, Math.PI, 15, 9, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),
  wallSlot(STORY53_STATION_IDS.southWall.seCornerCounter, 'southWall', '16,10', 'counter', 16, 10, Math.PI, 15, 9),

  // East Perimeter Wall (Col 16, Rows 1..9, facing West -X into chasm)
  wallSlot(STORY53_STATION_IDS.eastWall.counterNorth1, 'eastWall', '16,1', 'counter', 16, 1, -Math.PI / 2, 15, 1),
  wallSlot(STORY53_STATION_IDS.eastWall.counterNorth2, 'eastWall', '16,2', 'counter', 16, 2, -Math.PI / 2, 15, 2),
  wallSlot(STORY53_STATION_IDS.eastWall.trashBin, 'eastWall', '16,3', 'trash_bin', 16, 3, -Math.PI / 2, 15, 3),
  wallSlot(STORY53_STATION_IDS.eastWall.counterNorth3, 'eastWall', '16,4', 'counter', 16, 4, -Math.PI / 2, 15, 4),
  wallSlot(STORY53_STATION_IDS.eastWall.servingHatch, 'eastWall', '16,5..6', 'serving_station', 16, 5.5, -Math.PI / 2, 15, 5, {
    spanCellsXZ: [1, 2]
  }),
  wallSlot(STORY53_STATION_IDS.eastWall.counterSouth, 'eastWall', '16,7', 'counter', 16, 7, -Math.PI / 2, 15, 7),
  wallSlot(STORY53_STATION_IDS.eastWall.dirtyPlateReturn, 'eastWall', '16,8', 'dirty_plate_return', 16, 8, -Math.PI / 2, 15, 8),
  wallSlot(STORY53_STATION_IDS.eastWall.extinguisherCounter, 'eastWall', '16,9', 'extinguisher_counter', 16, 9, -Math.PI / 2, 15, 9, {
    initialContainer: { containerId: 'extinguisher_1', kind: 'extinguisher' }
  })
] as const;

export const STORY53_PLATFORM_ISLAND_SLOTS_DEV: readonly Story53PlatformIslandSlotDev[] = [
  {
    stationId: STORY53_STATION_IDS.platformIsland.counterNw,
    surfaceId: 'platformCenterIsland',
    islandColRow: 'I0,0',
    role: 'counter',
    localX: -0.7,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: -0.35,
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [[-0.7, -1.225], [-1.575, -0.35]]
  },
  {
    stationId: STORY53_STATION_IDS.platformIsland.counterN,
    surfaceId: 'platformCenterIsland',
    islandColRow: 'I1,0',
    role: 'counter',
    localX: 0,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: -0.35,
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [[0, -1.225]]
  },
  {
    stationId: STORY53_STATION_IDS.platformIsland.counterNe,
    surfaceId: 'platformCenterIsland',
    islandColRow: 'I2,0',
    role: 'counter',
    localX: 0.7,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: -0.35,
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [[0.7, -1.225], [1.575, -0.35]]
  },
  {
    stationId: STORY53_STATION_IDS.platformIsland.counterSw,
    surfaceId: 'platformCenterIsland',
    islandColRow: 'I0,1',
    role: 'counter',
    localX: -0.7,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: 0.35,
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [[-0.7, 1.225], [-1.575, 0.35]]
  },
  {
    stationId: STORY53_STATION_IDS.platformIsland.joystick,
    surfaceId: 'platformCenterIsland',
    islandColRow: 'I1,1',
    role: 'platform_joystick_console',
    localX: 0,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: 0.35,
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [[0, 1.225]]
  },
  {
    stationId: STORY53_STATION_IDS.platformIsland.counterSe,
    surfaceId: 'platformCenterIsland',
    islandColRow: 'I2,1',
    role: 'counter',
    localX: 0.7,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: 0.35,
    rotationY: 0,
    spanCellsXZ: [1, 1],
    localWorkPointsXZ: [[0.7, 1.225], [1.575, 0.35]]
  }
] as const;

export const STORY53_DOUBLE_SPAN_STATION_HALF_XZ_DEV: Readonly<
  Record<string, readonly [number, number]>
> = {
  [STORY53_STATION_IDS.northWall.sink]: [
    STORY53_DOUBLE_SPAN_HALF_GRID_DEV,
    STORY53_STATION_HALF_GRID_DEV
  ],
  [STORY53_STATION_IDS.eastWall.servingHatch]: [
    STORY53_STATION_HALF_GRID_DEV,
    STORY53_DOUBLE_SPAN_HALF_GRID_DEV
  ]
};

export const STORY53_INITIAL_CONTAINER_IDS = [
  'plate_1',
  'plate_2',
  'plate_3',
  'plate_4',
  'pot_1',
  'pot_2',
  'pot_3',
  'pan_1',
  'pan_2',
  'pan_3',
  'extinguisher_1'
] as const;

export const STORY53_INITIAL_PLATE_COUNT_OBSERVED = 4;
export const STORY53_INITIAL_POT_COUNT_OBSERVED = 3;
export const STORY53_INITIAL_PAN_COUNT_OBSERVED = 3;
export const STORY53_PLATE_STACK_STATUS =
  'Four white plates sit on perimeter corner-adjacent slots (North cols 1 & 15, South cols 1 & 15) in greeny_5_3.png and 03:59 opening frame; whether any slot begins stacked >1 is unverified DEV' as const;

export const STORY53_NON_PLAYABLE_DECOR_ANCHORS_DEV = [
  { id: 's53_decor_west_mine_carts', role: 'visual_only_mine_carts', x: -7.0, z: 0 },
  { id: 's53_decor_south_mine_tracks', role: 'visual_only_rail_tracks', x: 0, z: 4.55 },
  { id: 's53_decor_east_dining_tables', role: 'visual_only_diners', x: 7.35, z: 0 },
  { id: 's53_decor_north_cave_lanterns', role: 'visual_only_mine_wall', x: 0, z: -4.55 },
  { id: 's53_decor_platform_corner_ropes', role: 'visual_only_rigging', spanLocalXZ: [-2.1, 2.1, -1.75, 1.75] }
] as const;

export interface Story53LocalSpawnPoseDev {
  readonly spawnId: string;
  readonly platformId: Story53PlatformId;
  readonly deckZone: Story53SurfaceId;
  readonly localX: number;
  readonly localY: number;
  readonly localZ: number;
  readonly yaw: number;
}

export interface Story53SpawnPoseDev {
  readonly spawnId: string;
  readonly platformId: Story53PlatformId;
  readonly deckZone: Story53SurfaceId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

function resolveSpawnWorld(
  local: Story53LocalSpawnPoseDev,
  platformOffset: Story53PlatformOffsetDev = STORY53_PLATFORM_DOCKED_OFFSETS_DEV.center
): Story53SpawnPoseDev {
  const { x: dx, z: dz } = story53ClampPlatformOffset(platformOffset);
  return {
    spawnId: local.spawnId,
    platformId: local.platformId,
    deckZone: local.deckZone,
    x: Number((local.localX + dx).toFixed(4)),
    y: local.localY,
    z: Number((local.localZ + dz).toFixed(4)),
    yaw: local.yaw
  };
}

/**
 * Default actor spawn sequence on the central suspended elevator platform walkways:
 * - chef_1 (south deck facing center joystick), chef_2 (north deck across island),
 *   plus SE and SW deck corners aligned with 4P 03:59 observation (2a90VXdQwXg_sd1.jpg).
 */
export const STORY53_SPAWN_POSES_LOCAL_DEV: readonly Story53LocalSpawnPoseDev[] = [
  {
    spawnId: 's53_spawn_1_south_joystick',
    platformId: STORY53_PLATFORM_ID,
    deckZone: STORY53_SURFACE_IDS.platformSouthDeck,
    localX: 0,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: 1.225,
    yaw: Math.PI
  },
  {
    spawnId: 's53_spawn_2_north_island',
    platformId: STORY53_PLATFORM_ID,
    deckZone: STORY53_SURFACE_IDS.platformNorthDeck,
    localX: 0,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: -1.225,
    yaw: 0
  },
  {
    spawnId: 's53_spawn_3_east_se_dev',
    platformId: STORY53_PLATFORM_ID,
    deckZone: STORY53_SURFACE_IDS.platformEastDeck,
    localX: 1.575,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: 1.225,
    yaw: 0
  },
  {
    spawnId: 's53_spawn_4_west_sw_dev',
    platformId: STORY53_PLATFORM_ID,
    deckZone: STORY53_SURFACE_IDS.platformWestDeck,
    localX: -1.575,
    localY: STORY53_PLATFORM_DECK_TOP_Y_DEV,
    localZ: 1.225,
    yaw: 0
  }
] as const;

export const STORY53_SPAWN_POSES_DEV: readonly Story53SpawnPoseDev[] =
  STORY53_SPAWN_POSES_LOCAL_DEV.map((local) => resolveSpawnWorld(local));

export function getStory53SpawnPose(
  actorId: string,
  platformOffset?: Story53PlatformOffsetDev
): Story53SpawnPoseDev {
  const suffix = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  const index = Number.isFinite(suffix)
    ? Math.max(0, Math.floor(suffix) - 1) % STORY53_SPAWN_POSES_LOCAL_DEV.length
    : 0;
  return resolveSpawnWorld(STORY53_SPAWN_POSES_LOCAL_DEV[index], platformOffset);
}

export const STORY53_SPAWN_STATUS =
  'Earliest captures (03:59 4P 2a90VXdQwXg and 03:53 2P bCfw48aJAnw / XfgcyPK-GXo) confirm all chefs start on the central suspended wooden platform walkways because no outer perimeter floor exists; exact READY? 04:00 sub-cell coordinates and facing yaws remain DEV' as const;

export const STORY53_GEOMETRY_STATUS =
  '17x11 perimeter counter ring topology (NW..SE stations), 6x5 elevator platform around 3x2 center island, double sink (North 3..4) and double hatch (East 5..6) are directly confirmed from greeny_5_3.png and 2P/4P stills; metric scale (0.7m/cell), initial platform centering vs slight greeny west offset, 2D travel velocity and wall/work heights are authored DEV' as const;

export const STORY53_SOURCE_METADATA = {
  title: 'Overcooked! 2 Story 5-3 primary level overview and 2P/4P leaderboard captures',
  rankingsUrl: 'https://overcooked.greeny.dev/overcooked-2/story/5-3/2p',
  overviewImageUrl: 'https://overcooked.greeny.dev/assets/images/overcooked-2/story/5-3.png',
  videos: [
    'https://www.youtube.com/watch?v=zyVjvG-oepA',
    'https://www.youtube.com/watch?v=mF4XvOM7pXo',
    'https://www.youtube.com/watch?v=Rrw0jXmYDkQ',
    'https://www.youtube.com/watch?v=cKqNLkAyUb4',
    'https://www.youtube.com/watch?v=t9A-8m0WOlI',
    'https://www.youtube.com/watch?v=bCfw48aJAnw',
    'https://www.youtube.com/watch?v=sru9BWpllBI',
    'https://www.youtube.com/watch?v=PkoeE5jsre8',
    'https://www.youtube.com/watch?v=XfgcyPK-GXo',
    'https://www.youtube.com/watch?v=2a90VXdQwXg'
  ],
  checkedTimestamps: [
    {
      source: 'https://overcooked.greeny.dev/assets/images/overcooked-2/story/5-3.png',
      inGameTimer: null,
      note: 'Clean full overhead map (no HUD): 17x11 counter ring, 3x2 platform island with row-2 center joystick, 4 plates, 3 pots, 3 pans, 5 crates, double sink, 3 boards, trash, double hatch, purple return, extinguisher'
    },
    {
      source: 'https://www.youtube.com/watch?v=bCfw48aJAnw (sd1/sd2/maxresdefault)',
      inGameTimer: '03:53, 02:30 & End Summary',
      note: '2P (1933 pts): 03:53 opening [beef, chicken] tickets; end screen confirms 2P star thresholds (280 / 360 / 480 / 1050)'
    },
    {
      source: 'https://www.youtube.com/watch?v=zyVjvG-oepA (maxresdefault/sd1)',
      inGameTimer: '02:51 & 01:25',
      note: '2P WR #1 (2616 pts, TIP x4): docked North, all 3 burrito variants [chicken, mushroom, beef] legible, 3 rice pots bubbling South'
    },
    {
      source: 'https://www.youtube.com/watch?v=mF4XvOM7pXo (maxresdefault/sd1)',
      inGameTimer: '02:45 & 02:26',
      note: '2P #2 (2320 pts): 5 simultaneous tickets [chicken, beef, chicken, mushroom, beef], platform docked South/North, active <^v> joystick prompt'
    },
    {
      source: 'https://www.youtube.com/watch?v=Rrw0jXmYDkQ (maxresdefault/sd1)',
      inGameTimer: '02:44 & 02:35',
      note: '2P #4 (2187 pts): platform docked SE; all 3 pan hobs cooking beef/chicken/mushroom simultaneously'
    },
    {
      source: 'https://www.youtube.com/watch?v=PkoeE5jsre8 (sd1)',
      inGameTimer: '03:02',
      note: '2P (1462 pts): platform docked NW against sink (cols 3..4) and West crates up to Row 5 chicken, confirming 6x5 inner platform footprint'
    },
    {
      source: 'https://www.youtube.com/watch?v=cKqNLkAyUb4 (maxresdefault)',
      inGameTimer: '02:33',
      note: '2P #6 (2051 pts): platform docked NE near chopping boards and serving hatch'
    },
    {
      source: 'https://www.youtube.com/watch?v=XfgcyPK-GXo (sd1/sd2)',
      inGameTimer: '03:53 & 02:32',
      note: '2P (1243 pts): 03:53 score 0 [mushroom, chicken] tickets with chefs N & S on platform walkways'
    },
    {
      source: 'https://www.youtube.com/watch?v=sru9BWpllBI (sd1)',
      inGameTimer: '03:48',
      note: '2P #9 (1848 pts): early-round score 0 with 3 pots boiling rice'
    },
    {
      source: 'https://www.youtube.com/watch?v=2a90VXdQwXg (sd1/sd3)',
      inGameTimer: '03:59 & End Summary',
      note: '4P (1413 pts): 1 second elapsed (03:59, score 0, 240s clock) shows centered platform, untouched (X) joystick & all 4 chefs on platform walkways; end card confirms 4P star thresholds (300 / 360 / 500 / 900)'
    }
  ],
  roundDurationObservedSeconds: STORY53_OBSERVED_ROUND_DURATION_SECONDS,
  starThresholds2pObserved: STORY53_STAR_THRESHOLDS_2P_OBSERVED,
  starThresholds4pObserved: STORY53_STAR_THRESHOLDS_4P_OBSERVED,
  observedRecipes: STORY53_OBSERVED_RECIPE_IDS,
  crateIngredients: STORY53_OBSERVED_CRATE_INGREDIENTS,
  spawnStatus: STORY53_SPAWN_STATUS,
  geometryStatus: STORY53_GEOMETRY_STATUS,
  unverified: [
    'Exact YouTube playback timestamps (mm:ss) were not scrubbed; checked entries cite displayed in-game round timer values from downloaded preview/maxres thumbnails.',
    'Exact READY? 04:00 frame prior to first movement input (earliest captured 4P frame is 03:59 and 2P frames are 03:53).',
    'Initial platform horizontal bias in greeny_5_3.png (~0.8 cells west) vs centered 03:59 frame (2a90VXdQwXg_sd1).',
    'Exact world metric scale per grid cell (0.7m DEV), elevator 2D travel velocity (2.1 u/s DEV), acceleration/damping, and steering toggle/hold interaction.',
    '1P/3P star cutoffs, plate stack depths (>1), chopping/cooking/washing/return tick durations, and chasm throw return rules.'
  ]
} as const;
