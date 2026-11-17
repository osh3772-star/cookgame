/** Story 3-6 mine kitchen layout. All coordinates, dimensions and bounds are authored DEV values. */
export const STORY36_COURSE_ID = 'course_story_3_6_mine_kitchen';
export const STORY36_RECIPE_IDS = ['base.burrito.beef', 'base.burrito.chicken'] as const;
export const STORY36_INITIAL_ORDER_RECIPE_IDS = [
  'base.burrito.beef',
  'base.burrito.chicken'
] as const;
export const STORY36_RECIPE_STATUS =
  'both burrito variants are source-observed; initial order seed is authored DEV, not source-exact' as const;
export const STORY36_CRATE_INGREDIENTS = ['tortilla', 'rice', 'beef', 'chicken'] as const;
export const STORY36_CRATE_INGREDIENT_STATUS =
  'crate icons and readable gameplay recipe cards confirm tortilla/rice/beef/chicken inputs' as const;
export const STORY36_GRID_STEP_DEV = 0.7;
export const STORY36_STATION_MODEL_TARGET_XZ_DEV = STORY36_GRID_STEP_DEV;

export type Story36GroupId = 'northKitchen' | 'southKitchen' | 'supplyPlatform';

export const STORY36_GROUP_IDS = {
  northKitchen: 'northKitchen',
  southKitchen: 'southKitchen',
  supplyPlatform: 'supplyPlatform'
} as const satisfies Readonly<Record<Story36GroupId, Story36GroupId>>;

export interface Story36GroupOffset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Story36FloorRectDev {
  readonly id: string;
  readonly groupId: Story36GroupId;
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
  groupId: Story36GroupId,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number
): Story36FloorRectDev {
  const round = (value: number) => Number(value.toFixed(4));
  return {
    id,
    groupId,
    x,
    y,
    z,
    width,
    depth,
    minX: round(x - width / 2),
    maxX: round(x + width / 2),
    minZ: round(z - depth / 2),
    maxZ: round(z + depth / 2)
  };
}

/** Separate group-local floor rectangles; no connecting plank or bridge is authored. */
export const STORY36_LOCAL_FLOOR_RECTS_DEV: Readonly<
  Record<Story36GroupId, Story36FloorRectDev>
> = {
  northKitchen: floorRect('s36_north_kitchen_floor', 'northKitchen', 0, 0, 0, 6.3, 3.5),
  southKitchen: floorRect('s36_south_kitchen_floor', 'southKitchen', 0, 0, 0, 6.3, 3.5),
  supplyPlatform: floorRect('s36_supply_platform_floor', 'supplyPlatform', 0, 0, 0, 4.2, 2.8)
};

/** Initial translations mirror READY; no motion schedule is authored here. */
export const STORY36_INITIAL_WORLD_OFFSETS_DEV: Readonly<
  Record<Story36GroupId, Story36GroupOffset>
> = {
  northKitchen: { x: -2.1, y: 0, z: -3.15 },
  southKitchen: { x: 2.1, y: 0, z: 3.15 },
  supplyPlatform: { x: 6.3, y: 0, z: 0 }
};

export function story36FloorRectAt(
  groupId: Story36GroupId,
  offset: Story36GroupOffset
): Story36FloorRectDev {
  const local = STORY36_LOCAL_FLOOR_RECTS_DEV[groupId];
  return floorRect(
    `${local.id}_world`,
    groupId,
    local.x + offset.x,
    local.y + offset.y,
    local.z + offset.z,
    local.width,
    local.depth
  );
}

export const STORY36_INITIAL_WORLD_FLOOR_RECTS_DEV: Readonly<
  Record<Story36GroupId, Story36FloorRectDev>
> = {
  northKitchen: story36FloorRectAt(
    'northKitchen',
    STORY36_INITIAL_WORLD_OFFSETS_DEV.northKitchen
  ),
  southKitchen: story36FloorRectAt(
    'southKitchen',
    STORY36_INITIAL_WORLD_OFFSETS_DEV.southKitchen
  ),
  supplyPlatform: story36FloorRectAt(
    'supplyPlatform',
    STORY36_INITIAL_WORLD_OFFSETS_DEV.supplyPlatform
  )
};

export const STORY36_STATION_IDS = {
  northKitchen: {
    panBurnerLeft: 's36_north_pan_burner_1',
    panBurnerRight: 's36_north_pan_burner_2',
    servingHatch: 's36_north_serving_hatch',
    choppingBoardLeft: 's36_north_chopping_board_1',
    choppingBoardRight: 's36_north_chopping_board_2',
    plateCounter: 's36_north_plate_counter',
    upperBankWest1: 's36_north_upper_bank_west_1',
    upperBankWest2: 's36_north_upper_bank_west_2',
    upperBankWest3: 's36_north_upper_bank_west_3',
    upperBankMiddle: 's36_north_upper_bank_middle',
    upperBankEast: 's36_north_upper_bank_east',
    lowerLeftBankMiddle: 's36_north_lower_left_bank_middle',
    lowerRightPropSupport: 's36_north_lower_right_prop_support'
  },
  southKitchen: {
    potBurnerWest: 's36_south_pot_burner_1',
    potBurnerEast: 's36_south_pot_burner_2',
    plateWest: 's36_south_plate_1',
    plateSouthwest: 's36_south_plate_2',
    trash: 's36_south_trash',
    plateReturn: 's36_south_plate_return',
    leftStripNorth: 's36_south_left_strip_north',
    leftStripMiddle: 's36_south_left_strip_middle',
    bottomBankWest1: 's36_south_bottom_bank_west_1',
    bottomBankWest2: 's36_south_bottom_bank_west_2',
    bottomBankMiddle: 's36_south_bottom_bank_middle',
    bottomBankEast1: 's36_south_bottom_bank_east_1',
    bottomBankEast2: 's36_south_bottom_bank_east_2',
    plateReturnSupport: 's36_south_plate_return_support'
  },
  supplyPlatform: {
    tortillaCrate: 's36_supply_crate_tortilla',
    riceCrate: 's36_supply_crate_rice',
    beefCrate: 's36_supply_crate_beef',
    chickenCrate: 's36_supply_crate_chicken'
  }
} as const;

/** Red marker is visible by the north kitchen's right board; exact prop identity is unconfirmed. */
export const STORY36_RED_PROP_MARKER_ID = 's36_north_red_prop_marker';
export const STORY36_RED_PROP_MARKER_LOCAL_DEV = {
  groupId: 'northKitchen',
  x: 2.1,
  y: 0,
  z: 1.4,
  identityStatus: 'visible_red_prop_identity_unconfirmed'
} as const;

export const STORY36_INITIAL_CONTAINER_IDS = [
  'pan_1',
  'pan_2',
  'pot_1',
  'pot_2',
  'plate_1',
  'plate_2',
  'plate_3'
] as const;
export const STORY36_INITIAL_PAN_COUNT = 2;
export const STORY36_INITIAL_POT_COUNT = 2;
export const STORY36_INITIAL_PLATE_COUNT = 3;

export const STORY36_READY_TIMER_SECONDS_OBSERVED = 250;
/** Authored normal-round duration policy; the source countdown was observed across gameplay. */
export const STORY36_ROUND_DURATION_POLICY_SECONDS_DEV = 250;
export const STORY36_ROUND_DURATION_POLICY_STATUS =
  'normal 250-second DEV policy; source shows READY 04:10, gameplay 04:09, and countdown through waterfall' as const;
export const STORY36_GAMEPLAY_TIMER_SAMPLES = [
  {
    frame: '03_opening_orders_0008.000.png',
    decodedMediaSeconds: 7.991316,
    timerText: '04:09',
    remainingSeconds: 249
  },
  {
    frame: '05_plate_on_ingredient_raft_0071.680.png',
    decodedMediaSeconds: 71.6716,
    timerText: '03:06',
    remainingSeconds: 186
  },
  {
    frame: '06_plate_near_upper_raft_0074.720.png',
    decodedMediaSeconds: 74.707966,
    timerText: '03:02',
    remainingSeconds: 182
  },
  {
    frame: '07_plate_delivered_upper_0080.750.png',
    decodedMediaSeconds: 80.747333,
    timerText: '02:56',
    remainingSeconds: 176
  }
] as const;
export const STORY36_PLATE_RETURN_POLICY_DEV = {
  behavior: 'automatic_clean_plate_return',
  washingImplemented: false,
  sourceEvidence:
    'clean plate visible at lower-right marked location during waterfall and late play; no return animation traced',
  mechanismSourceConfirmed: false,
  timingStatus: 'unknown'
} as const;

/** DEV envelope around the initial groups; future motion may require a wider host envelope. */
export const STORY36_MOVEMENT_BOUNDS_DEV = {
  minX: -6,
  maxX: 9.1,
  minZ: -5.25,
  maxZ: 5.25
} as const;
export const STORY36_MOVEMENT_BOUNDS_STATUS_DEV =
  'authored initial three-group collision envelope; later source-observed upper-raft shift may require expansion' as const;
export const STORY36_VIEW_BOUNDS_DEV = {
  minX: -7.2,
  maxX: 10.1,
  minY: -1.2,
  maxY: 2.8,
  minZ: -6.3,
  maxZ: 6.3
} as const;

export const STORY36_SOURCE_METADATA = {
  title: 'Overcooked! 2 original base Story 3-6',
  creator: 'Voxel Voice',
  videoUrl: 'https://www.youtube.com/watch?v=mFHdVzD2lFs',
  sourcePackPath: 'artifacts/overcooked2_story_3-6/',
  sourceStatus: 'PRIMARY README, 14-frame manifest and mechanism addendum reviewed; key decoded times recorded',
  identityFrame: {
    file: '01_identity_0001.200.png',
    seekTargetSeconds: 1.2,
    decodedMediaSeconds: null,
    level: '3-6',
    starThresholds: [240, 300, 400]
  },
  readyFrame: {
    file: '02_ready_0005.200.png',
    decodedMediaSeconds: 5.188516,
    visibleTimer: '04:10',
    visibleGroups: ['northKitchen', 'southKitchen', 'supplyPlatform']
  },
  openingOrdersFrame: {
    file: '03_opening_orders_0008.000.png',
    decodedMediaSeconds: 7.991316,
    visibleTimer: '04:09'
  },
  initialLaneOrientationStatus:
    'native READY/order frames place supply raft on the right, despite a conflicting README sentence',
  plateCarryEvidence: [
    { file: '04_plate_before_crossing_0062.600.png', decodedMediaSeconds: 62.595866 },
    { file: '15_boarding_contact_66_800066.png', decodedMediaSeconds: 66.800066 },
    { file: '05_plate_on_ingredient_raft_0071.680.png', decodedMediaSeconds: 71.6716 },
    { file: '06_plate_near_upper_raft_0074.720.png', decodedMediaSeconds: 74.707966 },
    { file: '16_plate_unloading_contact_78_411666.png', decodedMediaSeconds: 78.411666 },
    { file: '07_plate_delivered_upper_0080.750.png', decodedMediaSeconds: 80.747333 }
  ],
  waterfallEvidence: [
    { file: '08_mine_before_waterfall_0123.800.png', decodedMediaSeconds: 123.790333 },
    { file: '09_waterfall_transition_0129.900.png', decodedMediaSeconds: 129.896433 },
    { file: '10_outdoor_after_waterfall_0135.900.png', decodedMediaSeconds: 135.88575 }
  ],
  upperRaftShiftEvidence: {
    file: '11_upper_raft_relative_shift_0141.900.png',
    decodedMediaSeconds: 141.89175
  },
  cleanPlateEvidence: {
    file: '12_clean_plate_and_equipment_0201.900.png',
    decodedMediaSeconds: 201.885016
  },
  crateIconStatus: STORY36_CRATE_INGREDIENT_STATUS,
  recipeStatus: STORY36_RECIPE_STATUS,
  groupMotionStatus:
    'mine: A/B relative layout fixed while C shuttles; outdoors: C is the local middle connector while A and B slide separately in different phases; path/period unknown',
  stageTransitionStatus:
    'waterfall before/during/after observed at123.790333/129.896433/135.885750s; exact trigger and route pending',
  crossRaftCarryStatus:
    'B-to-C boarding contact at66.800066s, plate carried on C, then edge-reach handoff to A at78.411666s; plate rests on A at80.747333s while chef remains on C, with no full disembark established',
  portalStatus: 'purple crystals/scenery are not evidenced portals',
  sinkStatus: 'no confidently identified sink or faucet in the primary source frames',
  plateReturnStatus:
    'DEV policy models no-wash automatic clean-plate return; source mechanism and timing unknown',
  connectivityStatus:
    'separate deck interiors with edge contact/handoffs; no permanent bridge or broad floor-interior overlap established',
  plateReturnPolicyDev: STORY36_PLATE_RETURN_POLICY_DEV,
  timerStatus: STORY36_ROUND_DURATION_POLICY_STATUS,
  geometryStatus: 'all dimensions, grid and bounds are DEV, not measurements'
} as const;
