/** Story 4-6 mine-kitchen observations from three local gameplay stills; geometry is DEV. */
export const STORY46_COURSE_ID = 'course_story_4_6_mine_burger';
export const STORY46_GRID_STEP_DEV = 0.7;
export const STORY46_STATION_HALF_GRID_DEV = STORY46_GRID_STEP_DEV / 2;
export const STORY46_FLOOR_TOP_Y_DEV = 0;

export const STORY46_RECIPE_CANDIDATE_IDS = [
  'base.burger.basic',
  'base.burger.cheese',
  'base.burger.cheese_lettuce',
  'base.burger.lettuce_tomato'
] as const;
export const STORY46_RECIPE_IDS = STORY46_RECIPE_CANDIDATE_IDS;
export const STORY46_RECIPE_STATUS =
  'Order tickets show a burger-shaped plated dish in all three stills. Candidate IDs use the base burger catalog, but the low-resolution ingredient rows do not reliably distinguish recipe variants or a confirmed order sequence.' as const;

export const STORY46_CRATE_INGREDIENT_CANDIDATES = [
  'burger_bun',
  'beef',
  'cheese',
  'lettuce',
  'tomato'
] as const;
export const STORY46_CRATE_INGREDIENT_STATUS =
  'Candidate ingredient set is derived from the catalog burger recipes and visible colored supply fixtures; exact icon-to-crate assignment is unresolved.' as const;

export interface Story46FloorRectDev {
  readonly id: string;
  readonly surfaceId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly supportStatus: 'observed_floor_candidate' | 'observed_crossing_span';
}

function floorRect(
  id: string,
  surfaceId: string,
  x: number,
  z: number,
  width: number,
  depth: number,
  supportStatus: Story46FloorRectDev['supportStatus']
): Story46FloorRectDev {
  const round = (n: number) => Number(n.toFixed(4));
  return {
    id,
    surfaceId,
    x,
    y: STORY46_FLOOR_TOP_Y_DEV,
    z,
    width,
    depth,
    minX: round(x - width / 2),
    maxX: round(x + width / 2),
    minZ: round(z - depth / 2),
    maxZ: round(z + depth / 2),
    supportStatus
  };
}

export const STORY46_SURFACE_IDS = {
  westBank: 's46_west_bank_floor',
  eastBank: 's46_east_bank_floor',
  northCrossing: 's46_north_crossing_span',
  southCrossing: 's46_south_crossing_span',
  centralChannel: 's46_central_channel'
} as const;

/** Separate west/east workbanks with two observed cross-channel stone spans. Dimensions are DEV. */
export const STORY46_FLOOR_RECTS_DEV: readonly Story46FloorRectDev[] = [
  floorRect('s46_west_bank_rect', STORY46_SURFACE_IDS.westBank, -3.15, 0, 4.9, 5.6, 'observed_floor_candidate'),
  floorRect('s46_east_bank_rect', STORY46_SURFACE_IDS.eastBank, 3.15, 0, 4.9, 5.6, 'observed_floor_candidate'),
  floorRect('s46_north_crossing_rect', STORY46_SURFACE_IDS.northCrossing, 0, -1.75, 4.2, 0.7, 'observed_crossing_span'),
  floorRect('s46_south_crossing_rect', STORY46_SURFACE_IDS.southCrossing, 0, 2.45, 4.2, 0.7, 'observed_crossing_span')
];

export const STORY46_WALKABLE_FLOOR_RECTS_DEV = STORY46_FLOOR_RECTS_DEV;

export const STORY46_CENTRAL_CHANNEL_BOUNDS_DEV = {
  minX: -0.7,
  maxX: 0.7,
  minZ: -2.8,
  maxZ: 2.8,
  supported: false
} as const;

export interface Story46MovingSurfaceCandidateDev {
  readonly surfaceId: string;
  readonly role: 'cross_channel_span';
  readonly observedRectId: string;
  readonly observedPoseDev: { readonly x: number; readonly y: number; readonly z: number };
  readonly motionConfirmed: false;
  readonly motionAxisDev: null;
  readonly pathOrEndpointsDev: null;
  readonly status: string;
}

/** The two spans appear in all three stills, but no frame proves a change of position. */
export const STORY46_MOVING_SURFACES_DEV: readonly Story46MovingSurfaceCandidateDev[] = [
  {
    surfaceId: STORY46_SURFACE_IDS.northCrossing,
    role: 'cross_channel_span',
    observedRectId: 's46_north_crossing_rect',
    observedPoseDev: { x: 0, y: 0, z: -1.75 },
    motionConfirmed: false,
    motionAxisDev: null,
    pathOrEndpointsDev: null,
    status: 'A tile span is visible at the north end of the channel in all stills; whether it moves is unresolved.'
  },
  {
    surfaceId: STORY46_SURFACE_IDS.southCrossing,
    role: 'cross_channel_span',
    observedRectId: 's46_south_crossing_rect',
    observedPoseDev: { x: 0, y: 0, z: 2.45 },
    motionConfirmed: false,
    motionAxisDev: null,
    pathOrEndpointsDev: null,
    status: 'A tile span is visible at the south end of the channel in all stills; whether it moves is unresolved.'
  }
];

export const STORY46_MOVING_SURFACE_STATUS =
  'The black/blue/green channel and two stone cross-spans are visible, but their apparent poses do not differ across the three stills. No motion path, axis, schedule, or walkability transition can be established from this evidence.' as const;

export const STORY46_ROOM_BOUNDS_DEV = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -2.8,
  maxZ: 2.8
} as const;
export const STORY46_MOVEMENT_BOUNDS_DEV = {
  minX: -5.25,
  maxX: 5.25,
  minZ: -2.45,
  maxZ: 2.45
} as const;
export const STORY46_THROW_BOUNDS_DEV = {
  minX: -5.25,
  maxX: 5.25,
  minZ: -2.45,
  maxZ: 2.45
} as const;
export const STORY46_VIEW_BOUNDS_DEV = {
  minX: -6.5,
  maxX: 6.5,
  minY: -1.5,
  maxY: 3.2,
  minZ: -4,
  maxZ: 4
} as const;

export interface Story46SpawnPoseDev {
  readonly spawnId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Safe open bank positions are authored; the gameplay stills do not show round-start spawn poses. */
export const STORY46_SPAWN_POSES_DEV: readonly Story46SpawnPoseDev[] = [
  { spawnId: 's46_spawn_1', x: -3.5, y: 0, z: -0.7, yaw: 0 },
  { spawnId: 's46_spawn_2', x: 3.5, y: 0, z: 0.7, yaw: Math.PI },
  { spawnId: 's46_spawn_3', x: -3.5, y: 0, z: 0.7, yaw: 0 },
  { spawnId: 's46_spawn_4', x: 3.5, y: 0, z: -0.7, yaw: Math.PI }
];

export function getStory46SpawnPose(actorId: string): Story46SpawnPoseDev {
  const suffix = Number(/(\d+)$/.exec(actorId)?.[1] ?? 1);
  const index = Number.isFinite(suffix)
    ? Math.max(0, Math.floor(suffix) - 1) % STORY46_SPAWN_POSES_DEV.length
    : 0;
  return STORY46_SPAWN_POSES_DEV[index];
}

export const STORY46_TIMER_SAMPLES_OBSERVED = [
  { frame: 'preview-1.jpg', timerText: '02:43' },
  { frame: 'preview-2.jpg', timerText: '01:52' },
  { frame: 'preview-3.jpg', timerText: '01:05' }
] as const;

export const STORY46_SOURCE_METADATA = {
  title: 'Overcooked! 2 Story 4-6 gameplay reference',
  videoUrl: 'https://youtu.be/QpC4jowkOd8',
  rankingsUrl: 'https://overcooked.greeny.dev/overcooked-2/story/4-6/2p',
  localPreviewPackPath: 'work/references/base-story-4-6-QpC4jowkOd8/',
  framesObserved: ['preview-1.jpg', 'preview-2.jpg', 'preview-3.jpg'],
  exactCaptureTimesStatus: 'unknown',
  recipeCandidateIds: STORY46_RECIPE_CANDIDATE_IDS,
  recipeStatus: STORY46_RECIPE_STATUS,
  crateIngredientCandidates: STORY46_CRATE_INGREDIENT_CANDIDATES,
  crateIngredientStatus: STORY46_CRATE_INGREDIENT_STATUS,
  timerSamples: STORY46_TIMER_SAMPLES_OBSERVED,
  movingSurfaceCandidates: STORY46_MOVING_SURFACES_DEV,
  movingSurfaceStatus: STORY46_MOVING_SURFACE_STATUS,
  unresolvedAspects: [
    'Room bounds, tile sizes, surface elevations and all coordinate-derived geometry are DEV approximations.',
    'Burger ticket variants and the mapping of small ingredient icons to candidate catalog recipes are unresolved.',
    'The two visible cross-spans remain at the same apparent positions in the stills; their motion or fixed nature is unconfirmed.',
    'Station types, counts, work heights, initial containers, cooking/washing policy, round-start queue and spawn locations are not fully observable.',
    'Exact frame timestamps and movement/collision transitions are unavailable from the local still pack.'
  ]
} as const;
