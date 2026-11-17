/** Story 3-6 mine kitchen layout. All coordinates, dimensions and bounds are authored DEV values. */
export const STORY36_COURSE_ID = 'course_story_3_6_mine_kitchen';
export const STORY36_RECIPE_IDS = ['base.burrito.beef', 'base.burrito.chicken'] as const;
export const STORY36_INITIAL_ORDER_RECIPE_IDS = [] as const;
export const STORY36_RECIPE_STATUS =
  'burrito beef/chicken cards confirmed; opening order sequence/seed not resolved' as const;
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
  northKitchen: { x: -2.1, y: 0, z: -2.8 },
  southKitchen: { x: -0.7, y: 0, z: 2.1 },
  supplyPlatform: { x: 6.3, y: 0, z: -1.4 }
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
    plateCounter: 's36_north_plate_counter'
  },
  southKitchen: {
    potBurnerWest: 's36_south_pot_burner_1',
    potBurnerEast: 's36_south_pot_burner_2',
    plateWest: 's36_south_plate_1',
    plateSouthwest: 's36_south_plate_2',
    trash: 's36_south_trash',
    plateReturn: 's36_south_plate_return'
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
/** DEV policy mirrors the READY display only; no gameplay clock behavior is implemented here. */
export const STORY36_ROUND_DURATION_POLICY_SECONDS_DEV = 250;
export const STORY36_ROUND_DURATION_POLICY_STATUS =
  'DEV policy mirrors READY 04:10; gameplay samples are observed separately and start relation is unresolved' as const;
export const STORY36_GAMEPLAY_TIMER_SAMPLES = [
  { frame: '04_plate_before_0071.680.png', decodedMediaSeconds: 71.68, timerText: '03:06', remainingSeconds: 186 },
  { frame: '05_plate_during_0074.720.png', decodedMediaSeconds: 74.72, timerText: '03:02', remainingSeconds: 182 },
  { frame: '06_plate_after_0080.750.png', decodedMediaSeconds: 80.75, timerText: '02:56', remainingSeconds: 176 }
] as const;

/** DEV envelope around the initial groups; future motion may require a wider host envelope. */
export const STORY36_MOVEMENT_BOUNDS_DEV = {
  minX: -6,
  maxX: 9.1,
  minZ: -5.25,
  maxZ: 4.55
} as const;
export const STORY36_MOVEMENT_BOUNDS_STATUS_DEV =
  'initial-layout integration envelope; later group motion pending source observation' as const;
export const STORY36_VIEW_BOUNDS_DEV = {
  minX: -7.2,
  maxX: 10.1,
  minY: -1.2,
  maxY: 2.8,
  minZ: -6.3,
  maxZ: 5.6
} as const;

export const STORY36_SOURCE_METADATA = {
  title: 'Overcooked! 2 original base Story 3-6',
  creator: 'Voxel Voice',
  videoUrl: 'https://www.youtube.com/watch?v=mFHdVzD2lFs',
  sourcePackPath: 'artifacts/overcooked2_story_3-6/',
  sourceStatus: 'identity, READY and gameplay frames01-06 inspected; README/manifest pending',
  identityFrame: {
    file: '01_identity_0001.200.png',
    decodedMediaSeconds: 1.2,
    level: '3-6',
    starThresholds: [240, 300, 400]
  },
  readyFrame: {
    file: '02_ready_0005.200.png',
    decodedMediaSeconds: 5.2,
    visibleTimer: '04:10',
    visibleGroups: ['northKitchen', 'southKitchen', 'supplyPlatform']
  },
  crateIconStatus: STORY36_CRATE_INGREDIENT_STATUS,
  recipeStatus: STORY36_RECIPE_STATUS,
  groupMotionStatus:
    'full-run coordinator observation confirms both kitchen rafts and supply raft move relative to one another; path/timing pending',
  stageTransitionStatus:
    'mine-to-outdoor-river waterfall transition observed; exact trigger and route pending',
  crossRaftCarryStatus:
    'chef visibly carries a plate across the small ingredient raft; exact handoff/policy pending',
  portalStatus: 'purple crystals/scenery are not evidenced portals',
  plateReturnStatus: 'dirty-plate return/washing policy pending source resolution',
  connectivityStatus: 'separate local floors only; no static bridge or cross-group floor connection authored',
  timerStatus: STORY36_ROUND_DURATION_POLICY_STATUS,
  geometryStatus: 'all dimensions, grid and bounds are DEV, not measurements'
} as const;
