/** Story 3-5 two-raft river kitchen. Every metric below is authored DEV geometry, not a source measurement. */
export const STORY35_COURSE_ID = 'course_story_3_5_river_raft_fried';
export const STORY35_RECIPE_IDS = [
  'base.fried.chicken',
  'base.fried.potato',
  'base.fried.combo'
] as const;
export const STORY35_INITIAL_ORDER_RECIPE_IDS = [
  'base.fried.chicken',
  'base.fried.potato'
] as const;
export const STORY35_CRATE_INGREDIENTS = ['potato', 'chicken'] as const;
export const STORY35_GRID_STEP_DEV = 0.7;
export const STORY35_STATION_MODEL_TARGET_XZ_DEV = STORY35_GRID_STEP_DEV;

/** Functional ownership IDs remain stable as the source rafts exchange positions. */
export type Story35RaftId = 'fryer' | 'prep';

export interface Story35RaftOffset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Story35RaftFloorRectDev {
  readonly id: string;
  readonly raftId: Story35RaftId;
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
  raftId: Story35RaftId,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number
): Story35RaftFloorRectDev {
  const round = (n: number) => Number(n.toFixed(4));
  return {
    id,
    raftId,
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

/** Separate local floor rectangles make the river between rafts unsupported. */
export const STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV: Readonly<
  Record<Story35RaftId, Story35RaftFloorRectDev>
> = {
  fryer: floorRect('s35_fryer_raft_local_floor', 'fryer', 0, 0, 0, 6.3, 3.5),
  prep: floorRect('s35_prep_raft_local_floor', 'prep', 0, 0, 0, 6.3, 3.5)
};

/** Initial world translations are independent from all raft-local station/floor coordinates. */
export const STORY35_RAFT_INITIAL_OFFSETS_DEV: Readonly<Record<Story35RaftId, Story35RaftOffset>> = {
  fryer: { x: -3.85, y: 0, z: 0 },
  prep: { x: 3.85, y: 0, z: 0 }
};

export function story35RaftFloorRectAt(
  raftId: Story35RaftId,
  offset: Story35RaftOffset
): Story35RaftFloorRectDev {
  const local = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId];
  return floorRect(
    `${local.id}_world`,
    raftId,
    local.x + offset.x,
    local.y + offset.y,
    local.z + offset.z,
    local.width,
    local.depth
  );
}

export const STORY35_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV: Readonly<
  Record<Story35RaftId, Story35RaftFloorRectDev>
> = {
  fryer: story35RaftFloorRectAt('fryer', STORY35_RAFT_INITIAL_OFFSETS_DEV.fryer),
  prep: story35RaftFloorRectAt('prep', STORY35_RAFT_INITIAL_OFFSETS_DEV.prep)
};

const INITIAL_FRYER_WORLD_FLOOR = STORY35_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV.fryer;
const INITIAL_PREP_WORLD_FLOOR = STORY35_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV.prep;

/** Initial inter-raft water gap; remains unsupported and has no authored bridge. */
export const STORY35_INITIAL_WATER_GAP_DEV = {
  minX: INITIAL_FRYER_WORLD_FLOOR.maxX,
  maxX: INITIAL_PREP_WORLD_FLOOR.minX,
  minZ: Math.max(INITIAL_FRYER_WORLD_FLOOR.minZ, INITIAL_PREP_WORLD_FLOOR.minZ),
  maxZ: Math.min(INITIAL_FRYER_WORLD_FLOOR.maxZ, INITIAL_PREP_WORLD_FLOOR.maxZ),
  supported: false
} as const;

/** Position exchange is observed; route, timing and exact movement remain unmeasured. */
export const STORY35_RAFT_MOTION_STATUS = 'position_exchange_observed_route_timing_unmeasured' as const;

/** Global DEV integration envelope reserves room beyond the initial raft footprint for later motion. */
export const STORY35_MOVEMENT_BOUNDS_DEV = {
  minX: -11.2,
  maxX: 11.2,
  minZ: -4.2,
  maxZ: 4.2
} as const;
export const STORY35_MOVEMENT_BOUNDS_STATUS_DEV = 'integration_envelope_not_source_motion' as const;
export const STORY35_VIEW_BOUNDS_DEV = {
  minX: -12.6,
  maxX: 12.6,
  minY: -1.2,
  maxY: 2.8,
  minZ: -5.6,
  maxZ: 5.6
} as const;

export const STORY35_STATION_IDS = {
  fryer: {
    serving: 's35_fryer_serving',
    plateReturn: 's35_fryer_plate_return',
    fryerLeft: 's35_fryer_1',
    fryerRight: 's35_fryer_2',
    potatoCrate: 's35_fryer_crate_potato',
    chickenCrate: 's35_fryer_crate_chicken'
  },
  prep: {
    boardLeft: 's35_prep_board_1',
    boardRight: 's35_prep_board_2',
    plateLeft: 's35_prep_plate_1',
    plateRight: 's35_prep_plate_2',
    sink: 's35_prep_sink',
    trash: 's35_prep_trash'
  }
} as const;

export const STORY35_INITIAL_CONTAINER_IDS = [
  'fry_basket_1',
  'fry_basket_2',
  'plate_1',
  'plate_2'
] as const;
export const STORY35_INITIAL_PLATE_COUNT = 2;
export const STORY35_INITIAL_FRY_BASKET_COUNT = 2;

export const STORY35_SOURCE_METADATA = {
  title: 'Overcooked! 2: Level 3-5 - 3 Stars Single Player!',
  creator: 'Voxel Voice',
  videoUrl: 'https://www.youtube.com/watch?v=1zjTtHgDhoA',
  sourcePackPath: 'artifacts/overcooked2_story_3-5/',
  sourceStatus: 'final README/manifest and mechanism clarification available; coordinator viewed native frames03/04 for open walking aisles',
  loadingCard: { level: '3-5', decodedMediaSeconds: 1.484816 },
  countdownSamples: [
    { displayed: '03:58', decodedMediaSeconds: 7.791116 },
    { displayed: '03:56', decodedMediaSeconds: 9.993316 }
  ],
  earlyCapture: '03_opening_recipes_ingredients.png',
  openingRecipeCards: ['base.fried.chicken', 'base.fried.potato'],
  laterObservedRecipeCard: 'base.fried.combo',
  dirtyReturnEvidence: 'frame07_dirty_plate_on_purple_return_pad',
  geometryStatus: 'all dimensions and grid are DEV, not measured',
  motionObservations: [
    'Opening: fryer/serving raft left; prep/sink raft right.',
    'Frame 07: upright rafts exchange left/right positions; fryer/serving raft right, prep/sink raft left.',
    'Frame 10: fryer/serving raft north of prep/sink raft.',
    'Frames 04/05: a chef carries the same plate through facing open centre aisles at the raft join.',
    'Clarification frames13-16: fryer passes north of prep in both exchange directions; no raft rotation observed.'
  ],
  motionStatus: STORY35_RAFT_MOTION_STATUS
} as const;
