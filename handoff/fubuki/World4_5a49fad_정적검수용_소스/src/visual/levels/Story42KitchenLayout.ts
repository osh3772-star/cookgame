/** Story 4-2 two-raft swamp kitchen layout. All coordinates, bounds, and timings are authored DEV values. */
export const STORY42_COURSE_ID = 'course_story_4_2_raft_kitchen';

export const STORY42_OBSERVED_ORDER_RECIPE_IDS = [
  'base.fried.chicken',
  'base.salad.tomato',
  'base.salad.lettuce'
] as const;

export const STORY42_CANDIDATE_FRIED_RECIPE_IDS = [
  'base.fried.potato',
  'base.fried.combo'
] as const;

export const STORY42_RECIPE_IDS = [
  'base.salad.lettuce',
  'base.salad.tomato',
  'base.fried.chicken',
  'base.fried.potato',
  'base.fried.combo'
] as const;

export const STORY42_INITIAL_ORDER_RECIPE_IDS = [
  'base.fried.chicken',
  'base.salad.tomato'
] as const;

export const STORY42_RECIPE_STATUS =
  'Order tickets observed: base.fried.chicken & base.salad.tomato at 03:48 (preview-1.jpg); base.salad.tomato & base.salad.lettuce at 01:57 (preview-2.jpg). Potato crate + fryer 1 potato bubble observed at 03:48; base.fried.potato & base.fried.combo included as catalog candidates pending full-video order verification.' as const;

export const STORY42_CRATE_INGREDIENTS = ['lettuce', 'tomato', 'chicken', 'potato'] as const;
export const STORY42_CRATE_INGREDIENT_STATUS =
  'Four crates observed: northRaft west bank has lettuce and a dark bottom-left crate (tomato inferred from base.salad.tomato tickets under 480x360 compression); southRaft east bank has chicken and potato.' as const;

export const STORY42_GRID_STEP_DEV = 0.7;
export const STORY42_STATION_HALF_GRID_DEV = STORY42_GRID_STEP_DEV / 2;
export const STORY42_STATION_MODEL_TARGET_XZ_DEV = STORY42_GRID_STEP_DEV;
export const STORY42_FLOOR_TOP_Y_DEV = 0;

export type Story42RaftId = 'northRaft' | 'southRaft';

export const STORY42_RAFT_IDS = {
  northRaft: 'northRaft',
  southRaft: 'southRaft'
} as const satisfies Readonly<Record<Story42RaftId, Story42RaftId>>;

export interface Story42RaftOffset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Story42RaftFloorRectDev {
  readonly id: string;
  readonly raftId: Story42RaftId;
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
  raftId: Story42RaftId,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number
): Story42RaftFloorRectDev {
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

/** Separate 9x5 raft-local floor footprints; river between rafts is unsupported. */
export const STORY42_RAFT_LOCAL_FLOOR_RECTS_DEV: Readonly<
  Record<Story42RaftId, Story42RaftFloorRectDev>
> = {
  northRaft: floorRect('s42_north_raft_local_floor', 'northRaft', 0, STORY42_FLOOR_TOP_Y_DEV, 0, 6.3, 3.5),
  southRaft: floorRect('s42_south_raft_local_floor', 'southRaft', 0, STORY42_FLOOR_TOP_Y_DEV, 0, 6.3, 3.5)
};

/** Separated pose reflecting preview-1.jpg (03:48); exact gap width is authored DEV. */
export const STORY42_RAFT_INITIAL_OFFSETS_DEV: Readonly<Record<Story42RaftId, Story42RaftOffset>> = {
  northRaft: { x: 0, y: 0, z: -2.45 },
  southRaft: { x: 0, y: 0, z: 2.45 }
};

/** Vertically docked pose reflecting preview-2.jpg (01:57) where north/south rims touch. */
export const STORY42_RAFT_DOCKED_OFFSETS_DEV: Readonly<Record<Story42RaftId, Story42RaftOffset>> = {
  northRaft: { x: 0, y: 0, z: -1.75 },
  southRaft: { x: 0, y: 0, z: 1.75 }
};

export function story42RaftFloorRectAt(
  raftId: Story42RaftId,
  offset: Story42RaftOffset = STORY42_RAFT_INITIAL_OFFSETS_DEV[raftId]
): Story42RaftFloorRectDev {
  const local = STORY42_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId];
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

export const STORY42_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV: Readonly<
  Record<Story42RaftId, Story42RaftFloorRectDev>
> = {
  northRaft: story42RaftFloorRectAt('northRaft', STORY42_RAFT_INITIAL_OFFSETS_DEV.northRaft),
  southRaft: story42RaftFloorRectAt('southRaft', STORY42_RAFT_INITIAL_OFFSETS_DEV.southRaft)
};

const INITIAL_NORTH_WORLD_FLOOR = STORY42_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV.northRaft;
const INITIAL_SOUTH_WORLD_FLOOR = STORY42_RAFT_INITIAL_WORLD_FLOOR_RECTS_DEV.southRaft;

export const STORY42_INITIAL_WATER_GAP_DEV = {
  minX: Math.max(INITIAL_NORTH_WORLD_FLOOR.minX, INITIAL_SOUTH_WORLD_FLOOR.minX),
  maxX: Math.min(INITIAL_NORTH_WORLD_FLOOR.maxX, INITIAL_SOUTH_WORLD_FLOOR.maxX),
  minZ: INITIAL_NORTH_WORLD_FLOOR.maxZ,
  maxZ: INITIAL_SOUTH_WORLD_FLOOR.minZ,
  supported: false
} as const;

export const STORY42_RAFT_MOTION_STATUS =
  'Separated vertically at 03:48 (preview-1.jpg) and vertically docked/touching along the centre seam at 01:57 (preview-2.jpg); full drift schedule, period, amplitude, easing and lateral sway remain unmeasured DEV' as const;

export const STORY42_MOVEMENT_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -5.6,
  maxZ: 5.6
} as const;

export const STORY42_THROW_BOUNDS_DEV = {
  minX: -5.25,
  maxX: 5.25,
  minZ: -5.25,
  maxZ: 5.25
} as const;

export const STORY42_VIEW_BOUNDS_DEV = {
  minX: -6.3,
  maxX: 6.3,
  minY: -1.2,
  maxY: 2.8,
  minZ: -6.3,
  maxZ: 6.3
} as const;

export const STORY42_STATION_IDS = {
  northRaft: {
    northCornerCounter: 's42_north_corner_counter',
    sink: 's42_north_sink',
    plateOneCounter: 's42_north_plate_1',
    fryerOne: 's42_north_fryer_1',
    plateTwoCounter: 's42_north_plate_2',
    fryerTwo: 's42_north_fryer_2',
    northEastCounter: 's42_north_east_counter',
    westUpperCounter: 's42_north_west_upper_counter',
    lettuceCrate: 's42_north_crate_lettuce',
    westLowerCounter: 's42_north_west_lower_counter',
    tomatoCrate: 's42_north_crate_tomato',
    trash: 's42_north_trash',
    belt1: 's42_north_belt_1',
    belt2: 's42_north_belt_2',
    belt3: 's42_north_belt_3',
    belt4: 's42_north_belt_4',
    belt5: 's42_north_belt_5',
    belt6: 's42_north_belt_6',
    belt7: 's42_north_belt_7'
  },
  southRaft: {
    belt1: 's42_south_belt_1',
    belt2: 's42_south_belt_2',
    belt3: 's42_south_belt_3',
    belt4: 's42_south_belt_4',
    belt5: 's42_south_belt_5',
    belt6: 's42_south_belt_6',
    belt7: 's42_south_belt_7',
    trash: 's42_south_trash',
    plateReturn: 's42_south_plate_return',
    chickenCrate: 's42_south_crate_chicken',
    potatoCrate: 's42_south_crate_potato',
    eastLowerCounter: 's42_south_east_lower_counter',
    southEastCornerCounter: 's42_south_corner_counter',
    southWestCounter: 's42_south_west_counter',
    boardLeft: 's42_south_board_1',
    southMiddleCounter: 's42_south_middle_counter',
    boardRight: 's42_south_board_2',
    southPreServingCounter: 's42_south_pre_serving_counter',
    servingHatch: 's42_south_serving_hatch'
  }
} as const;

export interface Story42CounterBeltTileDev {
  readonly stationId: string;
  readonly raftId: Story42RaftId;
  readonly localX: number;
  readonly localZ: number;
  readonly directionX: number;
  readonly directionZ: number;
  readonly sequenceIndex: number;
}

export interface Story42CounterBeltPathDev {
  readonly beltId: string;
  readonly raftId: Story42RaftId;
  readonly targetTrashStationId: string;
  readonly surfaceHeightDev: number;
  readonly speedUnitsPerSecondDev: number;
  readonly tiles: readonly Story42CounterBeltTileDev[];
  readonly status: string;
}

/** L-shaped counter-height conveyor strips feeding toward each raft's trash bin; speed & disposal trigger unmeasured DEV. */
export const STORY42_COUNTER_BELTS_DEV: Readonly<Record<Story42RaftId, Story42CounterBeltPathDev>> = {
  northRaft: {
    beltId: 's42_north_counter_belt',
    raftId: 'northRaft',
    targetTrashStationId: STORY42_STATION_IDS.northRaft.trash,
    surfaceHeightDev: 0.8,
    speedUnitsPerSecondDev: 0.7,
    tiles: [
      { stationId: STORY42_STATION_IDS.northRaft.belt1, raftId: 'northRaft', localX: 2.8, localZ: 0, directionX: 0, directionZ: 1, sequenceIndex: 0 },
      { stationId: STORY42_STATION_IDS.northRaft.belt2, raftId: 'northRaft', localX: 2.8, localZ: 0.7, directionX: 0, directionZ: 1, sequenceIndex: 1 },
      { stationId: STORY42_STATION_IDS.northRaft.belt3, raftId: 'northRaft', localX: 2.8, localZ: 1.4, directionX: -1, directionZ: 0, sequenceIndex: 2 },
      { stationId: STORY42_STATION_IDS.northRaft.belt4, raftId: 'northRaft', localX: 2.1, localZ: 1.4, directionX: -1, directionZ: 0, sequenceIndex: 3 },
      { stationId: STORY42_STATION_IDS.northRaft.belt5, raftId: 'northRaft', localX: 1.4, localZ: 1.4, directionX: -1, directionZ: 0, sequenceIndex: 4 },
      { stationId: STORY42_STATION_IDS.northRaft.belt6, raftId: 'northRaft', localX: 0.7, localZ: 1.4, directionX: -1, directionZ: 0, sequenceIndex: 5 },
      { stationId: STORY42_STATION_IDS.northRaft.belt7, raftId: 'northRaft', localX: 0, localZ: 1.4, directionX: -1, directionZ: 0, sequenceIndex: 6 }
    ],
    status: 'Counter-height blue chevron belt along east/south rim toward trash; 180-deg symmetric counterpart of southRaft belt; speed and end-trash disposal behavior unmeasured DEV'
  },
  southRaft: {
    beltId: 's42_south_counter_belt',
    raftId: 'southRaft',
    targetTrashStationId: STORY42_STATION_IDS.southRaft.trash,
    surfaceHeightDev: 0.8,
    speedUnitsPerSecondDev: 0.7,
    tiles: [
      { stationId: STORY42_STATION_IDS.southRaft.belt1, raftId: 'southRaft', localX: -2.8, localZ: 0, directionX: 0, directionZ: -1, sequenceIndex: 0 },
      { stationId: STORY42_STATION_IDS.southRaft.belt2, raftId: 'southRaft', localX: -2.8, localZ: -0.7, directionX: 0, directionZ: -1, sequenceIndex: 1 },
      { stationId: STORY42_STATION_IDS.southRaft.belt3, raftId: 'southRaft', localX: -2.8, localZ: -1.4, directionX: 1, directionZ: 0, sequenceIndex: 2 },
      { stationId: STORY42_STATION_IDS.southRaft.belt4, raftId: 'southRaft', localX: -2.1, localZ: -1.4, directionX: 1, directionZ: 0, sequenceIndex: 3 },
      { stationId: STORY42_STATION_IDS.southRaft.belt5, raftId: 'southRaft', localX: -1.4, localZ: -1.4, directionX: 1, directionZ: 0, sequenceIndex: 4 },
      { stationId: STORY42_STATION_IDS.southRaft.belt6, raftId: 'southRaft', localX: -0.7, localZ: -1.4, directionX: 1, directionZ: 0, sequenceIndex: 5 },
      { stationId: STORY42_STATION_IDS.southRaft.belt7, raftId: 'southRaft', localX: 0, localZ: -1.4, directionX: 1, directionZ: 0, sequenceIndex: 6 }
    ],
    status: 'Counter-height blue chevron belt along west/north rim; rightward chevron toward trash visibly observed in preview-1.jpg; speed and end-trash disposal behavior unmeasured DEV'
  }
};

export const STORY42_INITIAL_CONTAINER_IDS = [
  'fry_basket_1',
  'fry_basket_2',
  'plate_1',
  'plate_2',
  'plate_3',
  'plate_4'
] as const;
export const STORY42_INITIAL_FRY_BASKET_COUNT = 2;
export const STORY42_INITIAL_PLATE_COUNT = 4;

export const STORY42_PLATE_STACKS_DEV = {
  visiblePlatesObservedAt0348: 4,
  authoredPlateIdentities: 4,
  stackSizePerLocation: 1,
  stackSizeStatus:
    'Four plates observed in preview-1.jpg (03:48): two clean plates flanking northRaft fryer 1 plus two active plates on southRaft counters. Exact 04:00 opening stack size and initial placement remain unmeasured DEV.'
} as const;

export const STORY42_ROUND_DURATION_SECONDS_DEV = 240;
export const STORY42_ROUND_DURATION_POLICY_STATUS =
  'DEV 240-second policy; preview-1.jpg shows 03:48 (228s remaining, score 28) and preview-2.jpg shows 01:57 (117s remaining, score 1008 x4); opening 04:00 READY frame was not captured' as const;

export const STORY42_GAMEPLAY_TIMER_SAMPLES = [
  {
    frame: 'preview-1.jpg',
    timerText: '03:48',
    remainingSeconds: 228,
    scoreObserved: 28,
    raftStateObserved: 'separated_with_water_gap'
  },
  {
    frame: 'preview-2.jpg',
    timerText: '01:57',
    remainingSeconds: 117,
    scoreObserved: 1008,
    comboObserved: 'x4',
    raftStateObserved: 'docked_north_south_seam_touching'
  }
] as const;

export const STORY42_STAR_THRESHOLDS_2P_OBSERVED = [240, 300, 420, 1080] as const;

export const STORY42_EXTINGUISHER_STATUS =
  'No fire extinguisher visibly identified in preview-1.jpg or preview-2.jpg; none authored (presence or occlusion unconfirmed)' as const;

export const STORY42_SOURCE_METADATA = {
  title: 'Overcooked! 2 Story 4-2 duo 1944 world record',
  videoUrl: 'https://youtu.be/3bLGwWYIu3U',
  rankingsUrl: 'https://overcooked.greeny.dev/overcooked-2/story/4-2/2p',
  localPreviewPackPath: 'work/references/story42-gameplay-3bLGwWYIu3U/',
  framesObserved: ['preview-1.jpg', 'preview-2.jpg', 'preview-3.jpg'],
  levelBannerObserved: '4-2',
  starThresholds2pObserved: STORY42_STAR_THRESHOLDS_2P_OBSERVED,
  resultsBreakdownObserved: {
    ordersDelivered: 28,
    orderScore: 1120,
    tips: 824,
    ordersFailed: 0,
    totalScore: 1944
  },
  timerSamples: STORY42_GAMEPLAY_TIMER_SAMPLES,
  recipeStatus: STORY42_RECIPE_STATUS,
  crateIconStatus: STORY42_CRATE_INGREDIENT_STATUS,
  raftMotionStatus: STORY42_RAFT_MOTION_STATUS,
  plateStatus: STORY42_PLATE_STACKS_DEV.stackSizeStatus,
  extinguisherStatus: STORY42_EXTINGUISHER_STATUS,
  geometryStatus: 'All grid coordinates, bounds, raft offsets, collider extents and durations are authored DEV values, not measurements',
  uncertaintyStatus: [
    'Exact YouTube media seconds of preview-1/2/3 and full-video timeline outside the three local preview JPEGs were not inspected',
    'Opening 04:00 READY card, initial plate stack count/locations at 04:00, and 1P/3P/4P star thresholds were not captured',
    'Base.fried.potato and base.fried.combo order tickets were not seen in the two gameplay frames (inferred candidates from potato crate + active potato fryer bubble at 03:48)',
    'NorthRaft bottom-left crate icon is dark under 480x360 compression and identified as tomato by elimination with observed base.salad.tomato order tickets',
    'Raft oscillation period, amplitude, easing, lateral alignment changes, and cross-raft walking/handoff windows are unmeasured DEV',
    'Counter-height L-belt speed, item transfer rules, and belt-end trash disposal behavior are unmeasured DEV',
    'Chopping, frying, washing, and dirty-plate return durations remain unmeasured DEV; fire extinguisher presence is unconfirmed'
  ]
} as const;
