/** Story 4-4 two-island temple swamp kitchen layout. All coordinates, extents, and timings are authored DEV values. */
export const STORY44_COURSE_ID = 'course_story_4_4_temple_fry';

export const STORY44_OBSERVED_ORDER_RECIPE_IDS = [
  'base.fried.chicken',
  'base.fried.combo'
] as const;

export const STORY44_CANDIDATE_FRIED_RECIPE_IDS = ['base.fried.potato'] as const;

export const STORY44_RECIPE_IDS = [
  'base.fried.chicken',
  'base.fried.potato',
  'base.fried.combo'
] as const;

export const STORY44_INITIAL_ORDER_RECIPE_IDS = [
  'base.fried.chicken',
  'base.fried.combo'
] as const;

export const STORY44_RECIPE_STATUS =
  'Order tickets observed in preview-2.jpg (01:27): base.fried.chicken and base.fried.combo (chicken + potato). base.fried.potato included as candidate pending full-video order verification.' as const;

export const STORY44_CRATE_INGREDIENTS = ['chicken', 'potato'] as const;
export const STORY44_CRATE_INGREDIENT_STATUS =
  'Both chicken and potato ingredients are confirmed by preview-2.jpg order tickets and potato chopping at the left board; exact orange-unit crate vs fryer assignments at left-north/left-south/right-north under 480x360 compression are inferred DEV placements.' as const;

export const STORY44_GRID_STEP_DEV = 0.7;
export const STORY44_STATION_HALF_GRID_DEV = STORY44_GRID_STEP_DEV / 2;
export const STORY44_STATION_MODEL_TARGET_XZ_DEV = STORY44_GRID_STEP_DEV;
export const STORY44_FLOOR_TOP_Y_DEV = 0;

export type Story44KitchenSide = 'leftKitchen' | 'rightKitchen';
export type Story44BridgeId = 'northBridge' | 'southBridge';
export type Story44FloorAreaId = Story44KitchenSide | Story44BridgeId;
export type Story44SlidingBankId = 'leftBank' | 'rightBank';

export interface Story44AreaOffsetDev {
  readonly x: number;
  readonly z: number;
}

export interface Story44FloorRectDev {
  readonly id: string;
  readonly areaId: Story44FloorAreaId;
  readonly x: number;
  readonly z: number;
  readonly topY: number;
  readonly width: number;
  readonly depth: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function floorRect(
  id: string,
  areaId: Story44FloorAreaId,
  x: number,
  z: number,
  width: number,
  depth: number
): Story44FloorRectDev {
  const round = (n: number) => Number(n.toFixed(4));
  return {
    id,
    areaId,
    x,
    z,
    topY: STORY44_FLOOR_TOP_Y_DEV,
    width,
    depth,
    minX: round(x - width / 2),
    maxX: round(x + width / 2),
    minZ: round(z - depth / 2),
    maxZ: round(z + depth / 2)
  };
}

/** Local 6x10 kitchen islands (`leftKitchen`, `rightKitchen`) and 4x2 fixed bamboo bridges (`northBridge`, `southBridge`). */
export const STORY44_LOCAL_FLOOR_RECTS_DEV: Readonly<
  Record<Story44FloorAreaId, Story44FloorRectDev>
> = {
  leftKitchen: floorRect('s44_left_kitchen_floor_local', 'leftKitchen', 0, 0, 4.2, 7),
  rightKitchen: floorRect('s44_right_kitchen_floor_local', 'rightKitchen', 0, 0, 4.2, 7),
  northBridge: floorRect('s44_north_bridge_floor_local', 'northBridge', 0, 0, 2.8, 1.4),
  southBridge: floorRect('s44_south_bridge_floor_local', 'southBridge', 0, 0, 2.8, 1.4)
};

export const STORY44_AREA_OFFSETS_DEV: Readonly<
  Record<Story44FloorAreaId, Story44AreaOffsetDev>
> = {
  leftKitchen: { x: -3.5, z: 0 },
  rightKitchen: { x: 3.5, z: 0 },
  northBridge: { x: 0, z: -1.05 },
  southBridge: { x: 0, z: 1.4 }
};

export function story44FloorRectAt(
  areaId: Story44FloorAreaId,
  offset: Story44AreaOffsetDev = STORY44_AREA_OFFSETS_DEV[areaId]
): Story44FloorRectDev {
  const local = STORY44_LOCAL_FLOOR_RECTS_DEV[areaId];
  return floorRect(
    `${local.id}_world`,
    areaId,
    local.x + offset.x,
    local.z + offset.z,
    local.width,
    local.depth
  );
}

export const STORY44_FLOOR_RECTS_DEV: Readonly<Record<Story44FloorAreaId, Story44FloorRectDev>> = {
  leftKitchen: story44FloorRectAt('leftKitchen'),
  rightKitchen: story44FloorRectAt('rightKitchen'),
  northBridge: story44FloorRectAt('northBridge'),
  southBridge: story44FloorRectAt('southBridge')
};

export const STORY44_BRIDGE_IDS = {
  northBridge: 'northBridge',
  southBridge: 'southBridge'
} as const satisfies Readonly<Record<Story44BridgeId, Story44BridgeId>>;

export const STORY44_BRIDGE_RECTS_DEV: Readonly<Record<Story44BridgeId, Story44FloorRectDev>> = {
  northBridge: STORY44_FLOOR_RECTS_DEV.northBridge,
  southBridge: STORY44_FLOOR_RECTS_DEV.southBridge
};

/** Unsupported green swamp river zones between the two bridges and at north/south ends of the channel. */
export const STORY44_RIVER_HAZARD_ZONES_DEV = [
  {
    id: 's44_river_north_gap',
    minX: -1.4,
    maxX: 1.4,
    minZ: -3.5,
    maxZ: STORY44_FLOOR_RECTS_DEV.northBridge.minZ,
    supported: false
  },
  {
    id: 's44_river_center_gap',
    minX: -1.4,
    maxX: 1.4,
    minZ: STORY44_FLOOR_RECTS_DEV.northBridge.maxZ,
    maxZ: STORY44_FLOOR_RECTS_DEV.southBridge.minZ,
    supported: false
  },
  {
    id: 's44_river_south_gap',
    minX: -1.4,
    maxX: 1.4,
    minZ: STORY44_FLOOR_RECTS_DEV.southBridge.maxZ,
    maxZ: 3.5,
    supported: false
  }
] as const;

export const STORY44_MOVEMENT_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -3.5,
  maxZ: 3.5
} as const;

export const STORY44_THROW_BOUNDS_DEV = {
  minX: -5.25,
  maxX: 5.25,
  minZ: -3.15,
  maxZ: 3.15
} as const;

export const STORY44_VIEW_BOUNDS_DEV = {
  minX: -6.8,
  maxX: 6.8,
  minY: -1.2,
  maxY: 3.2,
  minZ: -4.9,
  maxZ: 4.9
} as const;

/** Checks whether `(x, z)` lies within any fixed kitchen island or connecting river bridge footprint. */
export function isStory44PointWalkable(x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const eps = 1e-9;
  const rects = [
    STORY44_FLOOR_RECTS_DEV.leftKitchen,
    STORY44_FLOOR_RECTS_DEV.rightKitchen,
    STORY44_FLOOR_RECTS_DEV.northBridge,
    STORY44_FLOOR_RECTS_DEV.southBridge
  ];
  return rects.some(
    (rect) =>
      x >= rect.minX - eps &&
      x <= rect.maxX + eps &&
      z >= rect.minZ - eps &&
      z <= rect.maxZ + eps
  );
}

export const STORY44_STATION_IDS = {
  leftKitchen: {
    northWestTrash: 's44_left_nw_trash',
    northCounter: 's44_left_top_counter',
    fryerOne: 's44_left_fryer_1',
    sink: 's44_left_sink',
    board: 's44_left_board',
    bankCounterOne: 's44_left_bank_counter_1',
    bankCounterTwo: 's44_left_bank_counter_2',
    southWestCounter: 's44_left_sw_counter',
    potatoCrate: 's44_left_potato_crate',
    southCounter: 's44_left_south_counter'
  },
  rightKitchen: {
    fryerTwo: 's44_right_fryer_2',
    chickenCrate: 's44_right_chicken_crate',
    northCounter: 's44_right_top_counter',
    northEastTrash: 's44_right_ne_trash',
    board: 's44_right_board',
    bankCounterOne: 's44_right_bank_counter_1',
    bankCounterTwo: 's44_right_bank_counter_2',
    dirtyPlateReturn: 's44_right_dirty_plate_return',
    servingHatch: 's44_right_serving_hatch',
    southCounter: 's44_right_bottom_counter'
  }
} as const;

export const STORY44_SLIDING_BANK_IDS = {
  leftBank: 'leftBank',
  rightBank: 'rightBank'
} as const satisfies Readonly<Record<Story44SlidingBankId, Story44SlidingBankId>>;

/** Opening `03:30` poses (`preview-1.jpg`): `leftBank` south, `rightBank` north. */
export const STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV: Readonly<
  Record<Story44SlidingBankId, number>
> = {
  leftBank: 0,
  rightBank: 0
};

/** Mid-round `01:27` poses (`preview-2.jpg`): `leftBank` shifted north, `rightBank` shifted south. */
export const STORY44_SLIDING_BANK_SHIFTED_OFFSETS_DEV: Readonly<
  Record<Story44SlidingBankId, number>
> = {
  leftBank: -2.1,
  rightBank: 2.1
};

export interface Story44SlidingBankSpecDev {
  readonly bankId: Story44SlidingBankId;
  readonly kitchenSide: Story44KitchenSide;
  readonly stationIds: readonly [string, string];
  readonly localX: number;
  readonly homeLocalZCenters: readonly [number, number];
  readonly minDeltaZDev: number;
  readonly maxDeltaZDev: number;
  readonly holdSecondsDev: number;
  readonly travelSecondsDev: number;
  readonly status: string;
}

export const STORY44_SLIDING_BANKS_DEV: Readonly<
  Record<Story44SlidingBankId, Story44SlidingBankSpecDev>
> = {
  leftBank: {
    bankId: 'leftBank',
    kitchenSide: 'leftKitchen',
    stationIds: [
      STORY44_STATION_IDS.leftKitchen.bankCounterOne,
      STORY44_STATION_IDS.leftKitchen.bankCounterTwo
    ],
    localX: -1.75,
    homeLocalZCenters: [1.05, 1.75],
    minDeltaZDev: -2.1,
    maxDeltaZDev: 0,
    holdSecondsDev: 12,
    travelSecondsDev: 4,
    status:
      'Observed south on west wall at 03:30 (preview-1.jpg) and north at 01:27 (preview-2.jpg); travel period, hold dwell, and tunnel/blocking rules are unmeasured DEV'
  },
  rightBank: {
    bankId: 'rightBank',
    kitchenSide: 'rightKitchen',
    stationIds: [
      STORY44_STATION_IDS.rightKitchen.bankCounterOne,
      STORY44_STATION_IDS.rightKitchen.bankCounterTwo
    ],
    localX: 1.75,
    homeLocalZCenters: [-1.75, -1.05],
    minDeltaZDev: 0,
    maxDeltaZDev: 2.1,
    holdSecondsDev: 12,
    travelSecondsDev: 4,
    status:
      'Observed north on east wall at 03:30 (preview-1.jpg) and south at 01:27 (preview-2.jpg); travel period, hold dwell, and tunnel/blocking rules are unmeasured DEV'
  }
};

export const STORY44_INITIAL_CONTAINER_IDS = [
  'fry_basket_1',
  'fry_basket_2',
  'plate_1',
  'plate_2',
  'plate_3'
] as const;
export const STORY44_INITIAL_FRY_BASKET_COUNT = 2;
export const STORY44_INITIAL_PLATE_COUNT = 3;

export const STORY44_PLATE_STACKS_DEV = {
  visiblePlatesObservedAt0330: 3,
  authoredPlateIdentities: 3,
  stackSizePerLocation: 1,
  stackSizeStatus:
    'Three clean plates observed at 03:30 (preview-1.jpg): 1 on left sliding bank, 2 on right sliding bank; stack height (>1) per slot unmeasured DEV'
} as const;

export const STORY44_ROUND_DURATION_SECONDS_OBSERVED = 210;
export const STORY44_ROUND_DURATION_POLICY_STATUS =
  'Observed 03:30 (210s) timer on opening READY banner in preview-1.jpg and 01:27 (87s) in preview-2.jpg' as const;

export const STORY44_GAMEPLAY_TIMER_SAMPLES = [
  {
    frame: 'preview-1.jpg',
    timerText: '03:30',
    remainingSeconds: 210,
    scoreObserved: 0,
    slidingBankStateObserved: 'leftBank_south_rightBank_north'
  },
  {
    frame: 'preview-2.jpg',
    timerText: '01:27',
    remainingSeconds: 87,
    scoreObserved: 728,
    comboObserved: 'x4',
    slidingBankStateObserved: 'leftBank_north_rightBank_south'
  }
] as const;

export const STORY44_STAR_THRESHOLDS_2P_OBSERVED = [220, 280, 380, 800] as const;

export const STORY44_EXTINGUISHER_STATUS =
  'A small red vertical object is partially visible near the north-east counter corner in preview-1.jpg under 480x360 compression, but whether it is an interactive fire extinguisher or prop is unconfirmed; none authored' as const;

export const STORY44_SOURCE_METADATA = {
  title: 'Base Story 4-4 gameplay reference',
  videoUrl: 'https://youtu.be/7x23p4Ua1ZA',
  rankingsUrl: 'https://overcooked.greeny.dev/overcooked-2/story/4-4/2p',
  localPreviewPackPath: 'work/references/base-story-4-4-7x23p4Ua1ZA/',
  sourceNotesFile: 'SOURCE.md',
  framesObserved: ['preview-1.jpg', 'preview-2.jpg', 'preview-3.jpg'],
  levelBannerObserved: '4-4',
  starThresholds2pObserved: STORY44_STAR_THRESHOLDS_2P_OBSERVED,
  timerSamples: STORY44_GAMEPLAY_TIMER_SAMPLES,
  recipeStatus: STORY44_RECIPE_STATUS,
  crateIconStatus: STORY44_CRATE_INGREDIENT_STATUS,
  plateStatus: STORY44_PLATE_STACKS_DEV.stackSizeStatus,
  extinguisherStatus: STORY44_EXTINGUISHER_STATUS,
  geometryStatus:
    'All world grid coordinates, extents, bridge widths, bank offsets, and durations are authored DEV values, not tile measurements',
  uncertaintyStatus: [
    'SOURCE.md notes exact capture times and tile measurements of preview-1/2/3.jpg are unknown',
    'base.fried.potato is included as a candidate recipe inferred from potato prep and base.fried.combo tickets; full-video ticket verification is needed',
    'Under 480x360 compression, crate vs fryer identities on left-north, left-south, and right-north orange perimeter stations and the right-south double unit vs serving hatch role are inferred DEV assignments',
    'Sliding 2-counter bank schedule, period, hold dwell, travel speed, and wall-tunnel/blocking rules remain unmeasured DEV',
    'Extinguisher interactivity vs decorative prop at north-east corner, trash bin placement, plate stack height, wash/return/chop/fry timings, and 1P/3P/4P star thresholds are unverified'
  ]
} as const;
