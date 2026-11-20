export const STORY43_COURSE_ID = 'course_story_4_3_conveyor_burger';
export const STORY43_RECIPE_IDS = [
  'base.burger.basic',
  'base.burger.cheese',
  'base.burger.cheese_lettuce'
] as const;
export const STORY43_OBSERVED_ORDER_RECIPE_IDS = [
  'base.burger.basic',
  'base.burger.cheese',
  'base.burger.cheese_lettuce'
] as const;
export const STORY43_INITIAL_ORDER_RECIPE_IDS_DEV = [
  'base.burger.basic',
  'base.burger.basic'
] as const;
export const STORY43_CRATE_INGREDIENTS = ['burger_bun', 'cheese', 'beef', 'lettuce'] as const;
export const STORY43_GRID_STEP_DEV = 0.7;
export const STORY43_STATION_HALF_GRID_DEV = STORY43_GRID_STEP_DEV / 2;
export const STORY43_STATION_MODEL_TARGET_XZ_DEV = STORY43_GRID_STEP_DEV;
export const STORY43_FLOOR_TOP_Y_DEV = 0;
export const STORY43_BELT_SPEED_DEV = 0.65;
export const STORY43_INITIAL_PLATE_COUNT = 3;
export const STORY43_INITIAL_PAN_COUNT = 2;
export const STORY43_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY43_REQUIRES_WASH_ON_RETURN = true;
export const STORY43_WASH_DURATION_TICKS_DEV = 2;
export const STORY43_RETURN_DELAY_TICKS_DEV = 4;
export const STORY43_PLATE_RETURN_MODE = 'dirty_return_requires_wash_dev' as const;

export const STORY43_SERVING_STATION_ID = 's43_serving';
export const STORY43_PLATE_RETURN_ID = 's43_plate_return';
export const STORY43_SINK_ID = 's43_sink';
export const STORY43_TRASH_ID = 's43_trash';
export const STORY43_EXTINGUISHER_STAND_ID = 's43_extinguisher_stand';
export const STORY43_HOB_STATION_IDS = ['s43_hob_1', 's43_hob_2'] as const;
export const STORY43_BOARD_STATION_IDS = ['s43_board_1', 's43_board_2'] as const;
export const STORY43_STATION_IDS = {
  serving: STORY43_SERVING_STATION_ID,
  crateBun: 's43_crate_bun',
  crateCheese: 's43_crate_cheese',
  crateBeef: 's43_crate_beef',
  crateLettuce: 's43_crate_lettuce',
  plate1: 's43_plate_1',
  plate2: 's43_plate_2',
  plate3: 's43_plate_3',
  sink: STORY43_SINK_ID,
  hob1: STORY43_HOB_STATION_IDS[0],
  hob2: STORY43_HOB_STATION_IDS[1],
  board1: STORY43_BOARD_STATION_IDS[0],
  board2: STORY43_BOARD_STATION_IDS[1],
  plateReturn: STORY43_PLATE_RETURN_ID,
  trash: STORY43_TRASH_ID,
  extinguisherStand: STORY43_EXTINGUISHER_STAND_ID
} as const;

export const STORY43_INITIAL_CONTAINER_IDS_DEV = [
  'plate_1',
  'plate_2',
  'plate_3',
  'pan_1',
  'pan_2'
] as const;

export interface Story43FloorRectDev {
  readonly id: string;
  readonly kind: 'left_kitchen' | 'right_kitchen' | 'conveyor_bridge';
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

function floorRect(
  id: string,
  kind: Story43FloorRectDev['kind'],
  x: number,
  z: number,
  width: number,
  depth: number
): Story43FloorRectDev {
  const round = (n: number) => Number(n.toFixed(4));
  return {
    id,
    kind,
    x,
    y: STORY43_FLOOR_TOP_Y_DEV,
    z,
    width,
    depth,
    minX: round(x - width / 2),
    maxX: round(x + width / 2),
    minZ: round(z - depth / 2),
    maxZ: round(z + depth / 2)
  };
}

export const STORY43_LEFT_KITCHEN_FLOOR_DEV = floorRect(
  's43_left_kitchen_floor',
  'left_kitchen',
  -2.8,
  0,
  7.0,
  5.6
);
export const STORY43_RIGHT_KITCHEN_FLOOR_DEV = floorRect(
  's43_right_kitchen_floor',
  'right_kitchen',
  4.2,
  0,
  4.2,
  5.6
);
export const STORY43_NORTH_BRIDGE_DEV = floorRect(
  's43_north_conveyor_bridge',
  'conveyor_bridge',
  1.4,
  -2.45,
  1.4,
  0.7
);
export const STORY43_SOUTH_BRIDGE_DEV = floorRect(
  's43_south_conveyor_bridge',
  'conveyor_bridge',
  1.4,
  2.45,
  1.4,
  0.7
);
export const STORY43_FLOOR_RECTS_DEV: readonly Story43FloorRectDev[] = [
  STORY43_LEFT_KITCHEN_FLOOR_DEV,
  STORY43_RIGHT_KITCHEN_FLOOR_DEV,
  STORY43_NORTH_BRIDGE_DEV,
  STORY43_SOUTH_BRIDGE_DEV
];
export const STORY43_WALKABLE_RECTS_DEV = STORY43_FLOOR_RECTS_DEV;

export const STORY43_CHASM_DEV = {
  id: 's43_central_chasm',
  minX: 0.7,
  maxX: 2.1,
  minZ: -2.1,
  maxZ: 2.1,
  supported: false
} as const;

export const STORY43_MOVEMENT_BOUNDS_DEV = {
  minX: -6.3,
  maxX: 6.3,
  minZ: -2.8,
  maxZ: 2.8
} as const;
export const STORY43_THROW_BOUNDS_DEV = STORY43_MOVEMENT_BOUNDS_DEV;
export const STORY43_VIEW_BOUNDS_DEV = {
  minX: -7.5,
  maxX: 7.5,
  minY: -1.6,
  maxY: 3.2,
  minZ: -4.2,
  maxZ: 4.2
} as const;

export interface Story43FloorBeltDev {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly velocityX: number;
  readonly velocityZ: number;
}

export interface Story43ConveyorSegmentDev extends Story43FloorBeltDev {
  readonly order: number;
  readonly role: 'north_crossing' | 'east_return' | 'south_crossing' | 'west_return';
  readonly directionLabel: 'east' | 'south' | 'west' | 'north';
}

export const STORY43_CONVEYOR_SEGMENTS_DEV: readonly Story43ConveyorSegmentDev[] = [
  {
    id: 's43_belt_north',
    order: 0,
    role: 'north_crossing',
    directionLabel: 'east',
    minX: -5.6,
    maxX: 5.6,
    minZ: -2.8,
    maxZ: -2.1,
    velocityX: STORY43_BELT_SPEED_DEV,
    velocityZ: 0
  },
  {
    id: 's43_belt_east',
    order: 1,
    role: 'east_return',
    directionLabel: 'south',
    minX: 5.6,
    maxX: 6.3,
    minZ: -2.1,
    maxZ: 2.1,
    velocityX: 0,
    velocityZ: STORY43_BELT_SPEED_DEV
  },
  {
    id: 's43_belt_south',
    order: 2,
    role: 'south_crossing',
    directionLabel: 'west',
    minX: -5.6,
    maxX: 5.6,
    minZ: 2.1,
    maxZ: 2.8,
    velocityX: -STORY43_BELT_SPEED_DEV,
    velocityZ: 0
  },
  {
    id: 's43_belt_west',
    order: 3,
    role: 'west_return',
    directionLabel: 'north',
    minX: -6.3,
    maxX: -5.6,
    minZ: -2.1,
    maxZ: 2.1,
    velocityX: 0,
    velocityZ: -STORY43_BELT_SPEED_DEV
  }
];
export const STORY43_FLOOR_BELTS_DEV: readonly Story43FloorBeltDev[] =
  STORY43_CONVEYOR_SEGMENTS_DEV;

export const STORY43_CONVEYOR_POLICY_DEV = {
  policyId: 'dev.story43_conveyor_ring.v1',
  direction: 'clockwise',
  speedUnitsPerSecondDev: STORY43_BELT_SPEED_DEV,
  tileWidthDev: STORY43_GRID_STEP_DEV,
  supportsChefsDev: true,
  supportsFloorItemsDev: true,
  status:
    'Blue perimeter conveyor ring and north/south crossings are visible; exact tile count, direction, speed, and chef/item behavior are unmeasured DEV values.'
} as const;

export const STORY43_SOURCE_METADATA = {
  recordingUrl: 'https://youtu.be/FiAP8AeMKrg',
  sourceUrl: 'https://overcooked.greeny.dev/overcooked-2/story/4-3/2p',
  primaryStills: ['preview-1.jpg', 'preview-2.jpg', 'preview-3.jpg'],
  supplementalSourceMap: 'https://overcooked.greeny.dev/assets/images/overcooked-2/story/4-3.png',
  supplementalArticle: 'https://coublood.hatenablog.com/entry/2020/07/23/180000',
  captureTimes: ['02:41', '01:53', '03:58'],
  measurementStatus:
    'Primary on-disk gameplay stills establish equipment and room topology; supplemental high-res map/article images were used only to disambiguate. No retail tile measurements are asserted; HUD times are observational only.'
} as const;

export const STORY43_GEOMETRY_STATUS =
  'Two kitchen areas separated by a central chasm, with a blue conveyor ring and north/south crossings visible. All floor rectangles, chasm extents, station coordinates, rotations, and conveyors are authored DEV values.' as const;
export const STORY43_STATION_STATUS =
  'Visible: serving window, bun/cheese/beef/lettuce crates, three clean plates, two pan hobs, a sink, two chopping boards, a purple return pad, a green-framed bin, and a red extinguisher candidate. Empty counters, right-bank counts, and exact station roles are DEV.' as const;
export const STORY43_RECIPE_STATUS =
  'Burger orders are visible across the stills. Tickets show basic, cheese, and cheese-lettuce variants; the four visible crates are bun, cheese, beef, and lettuce. Exact recipe weights and the full order queue are unmeasured.' as const;
export const STORY43_ROUTE_STATUS =
  'The blue conveyor ring and north/south crossings are visible around the central chasm. Exact directions, speeds, and whether floor ingredients also ride are unmeasured; authored as a clockwise 0.65 u/s ring DEV.' as const;
export const STORY43_RETURN_STATUS =
  'A purple return pad with a white plate sits on the right bank and a double sink sits on the left. Whether the pad auto-returns clean plates or requires washing is unmeasured; authored as a dirty return requiring wash, with DEV 2-tick wash and 4-tick return delay.' as const;
export const STORY43_SPAWN_STATUS =
  'Opening footage places chefs on both the left and right kitchens. Exact player-count-specific spawn slots, coordinates, and yaw are unmeasured DEV.' as const;
export const STORY43_TIMER_STATUS =
  'Stills show 02:41, 01:53, and 03:58. The opening frame was not captured; 240 seconds is authored DEV.' as const;
