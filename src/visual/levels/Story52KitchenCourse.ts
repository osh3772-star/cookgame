/**
 * Story 5-2 course assembly, cooking rules and order course.
 *
 * This file is the playable layer on top of `Story52KitchenLayout.ts`: it converts the authored
 * station slots into `Kitchen34StationPlacement`s, derives collision boxes, and pins down what the
 * four burger tickets actually require. It does not register the level, touch Story 5-1, or change
 * the shared kitchen engine.
 *
 * Ticket evidence is read from the 2P 4-star video https://www.youtube.com/watch?v=uNxh-JFhFaE
 * and the H255 frames `duo-1.jpg` (02:55), `duo-2.jpg` (01:40), `duo-3.jpg` (00:01).
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  STORY52_CENTRAL_BURNER_HAZARD_DEV,
  STORY52_COURSE_ID,
  STORY52_COURSE_TITLE_KO,
  STORY52_CRATE_INGREDIENTS,
  STORY52_EXTINGUISHER_STAND_ID,
  STORY52_FIRE_HAZARD_CELLS_DEV,
  STORY52_FIRE_HAZARD_POLICY_DEV,
  STORY52_FLOOR_RECTS_DEV,
  STORY52_GRID_STEP_DEV,
  STORY52_HOB_STATION_IDS,
  STORY52_INITIAL_CONTAINER_IDS_DEV,
  STORY52_INITIAL_PAN_COUNT_OBSERVED,
  STORY52_INITIAL_PLATE_COUNT_OBSERVED,
  STORY52_MOVEMENT_BOUNDS_DEV,
  STORY52_OBSERVED_ROUND_DURATION_SECONDS,
  STORY52_PLATE_RETURN_ID,
  STORY52_RECIPE_IDS,
  STORY52_RECIPE_STATUS,
  STORY52_ROOM_BOUNDS_DEV,
  STORY52_SERVING_STATION_ID,
  STORY52_SINK_ID,
  STORY52_SOURCE_METADATA,
  STORY52_SPAWN_POSES_DEV,
  STORY52_STATION_SLOTS_DEV,
  STORY52_STAR_THRESHOLDS_2P_OBSERVED,
  STORY52_THROW_BOUNDS_DEV,
  STORY52_TIMER_START_POLICY,
  STORY52_TRASH_ID,
  STORY52_VIEW_BOUNDS_DEV,
  STORY52_WASH_DURATION_TICKS_DEV,
  STORY52_RETURN_DELAY_TICKS_DEV,
  isStory52PointWalkable,
  type Story52StationRole,
  type Story52StationSlotDev
} from './Story52KitchenLayout';

export * from './Story52KitchenLayout';

/* ------------------------------------------------------------------------------------------
 * Cooking rules
 * ---------------------------------------------------------------------------------------- */

export interface Story52BurgerVariantRule {
  readonly recipeId: string;
  readonly labelKo: string;
  readonly extras: readonly string[];
  readonly ticketEvidence: string;
}

/**
 * Every observed ticket carries the pan-with-steam sub-icon under the meat, so pan-cooked beef is
 * the one required process. Cheese, lettuce and tomato are consumed as-is by the base catalog
 * recipes (`base.burger.*`), which is what the shared engine matches against.
 */
export const STORY52_COOKING_RULES = {
  requiredProcesses: ['pan_cook_beef'] as const,
  optionalIngredients: ['cheese', 'lettuce', 'tomato'] as const,
  mandatoryIngredients: ['burger_bun', 'beef'] as const,
  panHobCount: STORY52_HOB_STATION_IDS.length,
  panStationIds: STORY52_HOB_STATION_IDS,
  ticketSubIconLegend: {
    patty_with_pan_and_steam: 'beef must be pan-cooked',
    plain_bun: 'burger_bun, no prep',
    cheese_wedge: 'cheese, prepared (chopped) before plating',
    lettuce_head: 'lettuce, prepared (chopped) before plating',
    tomato: 'tomato, prepared (chopped) before plating'
  },
  choppingObservedInFootage: ['tomato', 'lettuce'] as const,
  /**
   * The base burger recipes use `prepared(lettuce/tomato/cheese)` and `pan(prepared(beef))`, and the
   * shared engine rejects raw choppables on a serving vessel. Chopping is therefore already modelled
   * as the engine's prep flag; `Story52KitchenRules.ts` adds the 5-2 board/plate/pan pre-gates.
   */
  choppingModeledByBaseRecipes: true,
  platingRule: 'assemble the finished burger on a clean plate, then carry it to the west serving hatch',
  variantRules: [
    {
      recipeId: 'base.burger.basic',
      labelKo: '기본 버거',
      extras: [],
      ticketEvidence: 'bun + pan-beef (00:01, 03:43)'
    },
    {
      recipeId: 'base.burger.cheese',
      labelKo: '치즈버거',
      extras: ['cheese'],
      ticketEvidence: 'bun + pan-beef + cheese (03:58 first ticket, 01:40, 00:01)'
    },
    {
      recipeId: 'base.burger.cheese_lettuce',
      labelKo: '양상추 치즈버거',
      extras: ['cheese', 'lettuce'],
      ticketEvidence: 'bun + lettuce + pan-beef + cheese (02:55, 01:40, 00:01)'
    },
    {
      recipeId: 'base.burger.lettuce_tomato',
      labelKo: '양상추·토마토 버거',
      extras: ['lettuce', 'tomato'],
      ticketEvidence: 'bun + lettuce + tomato + pan-beef (03:58 second ticket, 01:40 twice)'
    }
  ] as readonly Story52BurgerVariantRule[],
  rulesModule: 'Story52KitchenRules.ts',
  hostWiring: 'connected',
  status:
    'Pan-cooked beef is the only heat process the tickets demand. Tomato and lettuce are chopped on the three boards; the base burger recipes already require prepared(lettuce/tomato/cheese) and pan(prepared(beef)), so the engine recipes stay unchanged. Story52KitchenRules.ts turns those requirements into 5-2-only board, plate and pan pre-gates, and the controller calls them under world4.key === "story52".' as const
} as const;

/* ------------------------------------------------------------------------------------------
 * Order course
 * ---------------------------------------------------------------------------------------- */

export interface Story52OrderCourseSample {
  readonly sampleId: string;
  readonly videoTimeSeconds: number;
  readonly inGameTimer: string;
  readonly score: number;
  readonly tipMultiplier: number;
  readonly ticketRecipeIds: readonly string[];
  readonly frameFiles: readonly string[];
  readonly note: string;
}

/** The first ticket of the round: bun + pan-beef + cheese, leftmost at 03:58. */
export const STORY52_FIRST_ORDER = {
  recipeId: 'base.burger.cheese',
  ticketIngredientIds: ['burger_bun', 'beef', 'cheese'] as const,
  videoTimeSeconds: 16,
  inGameTimer: '03:58',
  score: 0,
  frameFiles: ['t03-58-tickets.png', 't04-00.png'] as const,
  status:
    'At 04:00 the bar is still animating in; the first fully drawn bar (03:58) holds exactly two tickets and the leftmost is the cheese burger.' as const
} as const;

/** Only the two tickets present at round start; the basic ticket arrives later. */
export const STORY52_COURSE_INITIAL_ORDER_RECIPE_IDS = [
  'base.burger.cheese',
  'base.burger.lettuce_tomato'
] as const;

export const STORY52_ORDER_COURSE_SAMPLES: readonly Story52OrderCourseSample[] = [
  {
    sampleId: 's52_course_round_start',
    videoTimeSeconds: 16,
    inGameTimer: '03:58',
    score: 0,
    tipMultiplier: 0,
    ticketRecipeIds: ['base.burger.cheese', 'base.burger.lettuce_tomato'],
    frameFiles: ['t03-58-tickets.png'],
    note: 'Opening queue. First ticket = cheese, second = lettuce_tomato.'
  },
  {
    sampleId: 's52_course_03_43',
    videoTimeSeconds: 30,
    inGameTimer: '03:43',
    score: 0,
    tipMultiplier: 0,
    ticketRecipeIds: [
      'base.burger.cheese',
      'base.burger.lettuce_tomato',
      'base.burger.basic'
    ],
    frameFiles: ['f30-tickets-wide.png'],
    note: 'Third ticket (basic) added; the opening pair is still unserved.'
  },
  {
    sampleId: 's52_course_02_55',
    videoTimeSeconds: 78,
    inGameTimer: '02:55',
    score: 316,
    tipMultiplier: 4,
    ticketRecipeIds: [
      'base.burger.cheese_lettuce',
      'base.burger.basic',
      'base.burger.cheese',
      'base.burger.cheese_lettuce'
    ],
    frameFiles: ['f78-tickets-wide.png', 'duo-1.jpg'],
    note: 'Mid-round four-ticket set; the opening pair has already been served.'
  },
  {
    sampleId: 's52_course_02_33',
    videoTimeSeconds: 100,
    inGameTimer: '02:33',
    score: 500,
    tipMultiplier: 4,
    ticketRecipeIds: [
      'base.burger.cheese',
      'base.burger.cheese_lettuce',
      'base.burger.cheese',
      'base.burger.lettuce_tomato'
    ],
    frameFiles: ['s52-100.png'],
    note: 'Four tickets while four deck fire jets are active.'
  },
  {
    sampleId: 's52_course_01_40',
    videoTimeSeconds: 153,
    inGameTimer: '01:40',
    score: 740,
    tipMultiplier: 4,
    ticketRecipeIds: [
      'base.burger.cheese_lettuce',
      'base.burger.cheese',
      'base.burger.lettuce_tomato',
      'base.burger.lettuce_tomato',
      'base.burger.cheese_lettuce'
    ],
    frameFiles: ['duo-2.jpg', 'f153-tickets-wide.png'],
    note: 'H255 01:40 frame: five tickets, two identical lettuce_tomato orders, and fire inside the kitchen. This is a mid-round set, not the first ticket.'
  },
  {
    sampleId: 's52_course_00_01',
    videoTimeSeconds: 253,
    inGameTimer: '00:01',
    score: 1300,
    tipMultiplier: 4,
    ticketRecipeIds: [
      'base.burger.basic',
      'base.burger.basic',
      'base.burger.lettuce_tomato',
      'base.burger.cheese',
      'base.burger.cheese_lettuce'
    ],
    frameFiles: ['duo-3.jpg', 't0001-tickets.png'],
    note: 'H255 end frame; all four variants are still in rotation.'
  }
] as const;

export const STORY52_ORDER_COURSE_STATUS =
  'Opening state is two tickets [cheese, lettuce_tomato] and the leftmost cheese burger is the first ticket. The third ticket (basic) appears by 03:43. The 01:40 frame is a five-ticket mid-round set [cheese_lettuce, cheese, lettuce_tomato, lettuce_tomato, cheese_lettuce]. The layout export STORY52_INITIAL_ORDER_RECIPE_IDS_DEV lists three ids because it folds the 03:43 addition into the opening queue; the engine seed here uses only the two ids present at 04:00.' as const;

/* ------------------------------------------------------------------------------------------
 * Station placement conversion
 * ---------------------------------------------------------------------------------------- */

const REGION_LABELS: Readonly<Record<Story52StationSlotDev['region'], string>> = {
  westPerimeter: '서쪽',
  northBar: '북쪽',
  centerIsland: '중앙',
  southBar: '남쪽',
  eastPerimeter: '동쪽'
};

const INGREDIENT_LABELS: Readonly<Record<string, string>> = {
  burger_bun: '번',
  beef: '소고기',
  cheese: '치즈',
  lettuce: '양상추',
  tomato: '토마토'
};

function story52SimKind(role: Story52StationRole): Kitchen34StationPlacement['simKind'] {
  switch (role) {
    case 'serving_station':
      return 'serving_station';
    case 'hob':
      return 'hob';
    case 'chopping_board':
      return 'chopping_board';
    case 'trash_bin':
      return 'trash_bin';
    case 'crate':
      return 'ingredient_crate';
    case 'sink':
      return 'sink';
    case 'dirty_plate_return':
      return 'return_station';
    default:
      return 'counter';
  }
}

function story52EquipmentKey(role: Story52StationRole): Kitchen34StationPlacement['equipmentKey'] {
  switch (role) {
    case 'serving_station':
      return 'serving';
    case 'hob':
      return 'pan_hob';
    case 'chopping_board':
      return 'chopping_board';
    case 'crate':
      return 'crate';
    case 'sink':
      return 'sink';
    case 'dirty_plate_return':
      return 'return';
    default:
      return 'counter';
  }
}

function story52WorkY(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'hob':
      return 0.864;
    case 'serving_station':
      return 0.869;
    case 'chopping_board':
      return 0.84;
    case 'sink':
      return 0.82;
    case 'trash_bin':
      return 0.82;
    case 'return_station':
      return 0.84;
    default:
      return 0.8;
  }
}

function story52StationLabel(slot: Story52StationSlotDev): string {
  const region = REGION_LABELS[slot.region];
  switch (slot.role) {
    case 'serving_station':
      return '서쪽 배식 해치';
    case 'hob':
      return `${region} 팬 화구`;
    case 'chopping_board':
      return `${region} 도마`;
    case 'crate':
      return `${INGREDIENT_LABELS[slot.crateIngredient ?? ''] ?? '재료'} 상자`;
    case 'sink':
      return '중앙 싱크대';
    case 'dirty_plate_return':
      return '동쪽 접시 반환대';
    case 'trash_bin':
      return '서쪽 쓰레기통';
    case 'extinguisher_counter':
      return '동쪽 소화기 거치대';
    default:
      return `${region} 작업대`;
  }
}

function story52InitialContainer(
  slot: Story52StationSlotDev
): Kitchen34StationPlacement['initialContainer'] {
  const container = slot.initialContainer;
  if (!container || container.kind === 'extinguisher') return undefined;
  return { containerId: container.containerId, kind: container.kind };
}

function story52StationPlacement(slot: Story52StationSlotDev): Kitchen34StationPlacement {
  const simKind = story52SimKind(slot.role);
  const equipmentKey = story52EquipmentKey(slot.role);
  const [workX, workZ] = slot.workPointXZ;
  const position: Vec3Tuple = [slot.x, slot.y, slot.z];
  const workPoint: Vec3Tuple = [workX, story52WorkY(simKind), workZ];
  const initialContainer = story52InitialContainer(slot);
  return {
    stationId: slot.stationId,
    labelKo: story52StationLabel(slot),
    simKind,
    equipmentKey,
    position,
    workPoint,
    rotationY: slot.rotationY,
    ...(slot.crateIngredient ? { defaultCrateIngredientId: slot.crateIngredient } : {}),
    ...(initialContainer ? { initialContainer } : {})
  };
}

export const STORY52_STATIONS_DEV: readonly Kitchen34StationPlacement[] =
  STORY52_STATION_SLOTS_DEV.map(story52StationPlacement);

function story52StationCollider(slot: Story52StationSlotDev): StaticBoxXZ {
  const [spanX, spanZ] = slot.spanCellsXZ;
  const halfX = (spanX * STORY52_GRID_STEP_DEV) / 2;
  const halfZ = (spanZ * STORY52_GRID_STEP_DEV) / 2;
  return {
    id: slot.stationId,
    minX: Number((slot.x - halfX).toFixed(4)),
    maxX: Number((slot.x + halfX).toFixed(4)),
    minZ: Number((slot.z - halfZ).toFixed(4)),
    maxZ: Number((slot.z + halfZ).toFixed(4))
  };
}

export const STORY52_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY52_STATION_SLOTS_DEV.map(story52StationCollider);

/** The west wall is split so the serving hatch strip stays open. */
export const STORY52_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  {
    id: 's52_wall_west_north',
    minX: STORY52_ROOM_BOUNDS_DEV.minX,
    maxX: STORY52_MOVEMENT_BOUNDS_DEV.minX,
    minZ: STORY52_ROOM_BOUNDS_DEV.minZ,
    maxZ: -1.05
  },
  {
    id: 's52_wall_west_south',
    minX: STORY52_ROOM_BOUNDS_DEV.minX,
    maxX: STORY52_MOVEMENT_BOUNDS_DEV.minX,
    minZ: 0.35,
    maxZ: STORY52_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's52_wall_east',
    minX: STORY52_MOVEMENT_BOUNDS_DEV.maxX,
    maxX: STORY52_ROOM_BOUNDS_DEV.maxX,
    minZ: STORY52_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY52_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's52_wall_north',
    minX: STORY52_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY52_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY52_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY52_MOVEMENT_BOUNDS_DEV.minZ
  },
  {
    id: 's52_wall_south',
    minX: STORY52_MOVEMENT_BOUNDS_DEV.minX,
    maxX: STORY52_MOVEMENT_BOUNDS_DEV.maxX,
    minZ: STORY52_MOVEMENT_BOUNDS_DEV.maxZ,
    maxZ: STORY52_ROOM_BOUNDS_DEV.maxZ
  }
];

export const STORY52_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY52_STATION_COLLISION_BOXES_DEV,
  ...STORY52_WALL_COLLISION_BOXES_DEV
];

export function isStory52CourseWalkable(x: number, z: number): boolean {
  return isStory52PointWalkable(x, z);
}

/* ------------------------------------------------------------------------------------------
 * Timer, washing and hazard policy
 * ---------------------------------------------------------------------------------------- */

export const STORY52_TIMER_POLICY = {
  durationSeconds: STORY52_OBSERVED_ROUND_DURATION_SECONDS,
  startRule: STORY52_TIMER_START_POLICY,
  observedSamples: [
    { videoTimeSeconds: 13, inGameTimer: '04:00', score: 0 },
    { videoTimeSeconds: 78, inGameTimer: '02:55', score: 316 },
    { videoTimeSeconds: 153, inGameTimer: '01:40', score: 740 },
    { videoTimeSeconds: 253, inGameTimer: '00:01', score: 1300 }
  ],
  starThresholds2p: STORY52_STAR_THRESHOLDS_2P_OBSERVED,
  status: 'Countdown runs immediately from GO!; 04:00 to 00:00 is a 240 s round.' as const
} as const;

export const STORY52_SERVING_POLICY = {
  stationId: STORY52_SERVING_STATION_ID,
  side: 'west',
  deliveryRule: 'carry the plated burger to the west hatch; it spans rows 4..5 across the gap to the dining annex',
  rulesModule: 'Story52KitchenRules.ts',
  hostWiring: 'connected',
  status:
    'The west double-span hatch is the only serving fixture; the dining annex behind it is decor and is not walkable. The controller calls evaluateStory52Serve before the engine serve path and passes the returned tip value to serveHeldDish.' as const
} as const;

export const STORY52_WASHING_POLICY = {
  requiredObserved: true,
  dirtyPlateReturnStationId: STORY52_PLATE_RETURN_ID,
  sinkStationId: STORY52_SINK_ID,
  trashStationId: STORY52_TRASH_ID,
  extinguisherStationId: STORY52_EXTINGUISHER_STAND_ID,
  washDurationTicksDev: STORY52_WASH_DURATION_TICKS_DEV,
  returnDelayTicksDev: STORY52_RETURN_DELAY_TICKS_DEV,
  initialPanCount: STORY52_INITIAL_PAN_COUNT_OBSERVED,
  initialPlateCount: STORY52_INITIAL_PLATE_COUNT_OBSERVED,
  status:
    'Dirty plates visibly accumulate in the east return bin and are washed at the island sink; the exact wash/return tick counts are DEV, not measured.' as const
} as const;

export const STORY52_HAZARD_POLICY = {
  centralBurnerPit: STORY52_CENTRAL_BURNER_HAZARD_DEV,
  fireHazardCellsDev: STORY52_FIRE_HAZARD_CELLS_DEV,
  firePolicyDev: STORY52_FIRE_HAZARD_POLICY_DEV,
  runtimeModule: 'Story52FireRuntime.ts',
  sceneAdapter: 'Story52FireSceneAdapter.ts',
  hostWiring: 'connected',
  status:
    'The centre burner pit burns for the whole round, four vertical jet gates erupt across Col 3 / Col 7 mid-round, the east aisle barrier ignites, and late-round fires reach the perimeter. The fire runtime is advanced from the play tick, the scene adapter is mounted in the 5-2 course group, and floor fire blocks movement only while the adapter is visible. The adapter procedural visuals are a Fubuki review item.' as const
} as const;

export const STORY52_COURSE_READINESS = {
  stationPlacements: 'ready_dev',
  cookingRules: 'connected_pending_verification',
  orderCourse: 'ready_observed',
  collisionBoxes: 'ready_dev',
  fireHazardRuntime: 'runtime_and_scene_connected_pending_verification',
  servingRuntime: 'serving_connected_pending_verification',
  verification: 'pending_fubuki'
} as const;

export const STORY52_COURSE_METADATA = {
  courseId: STORY52_COURSE_ID,
  titleKo: STORY52_COURSE_TITLE_KO,
  source: STORY52_SOURCE_METADATA,
  recipeIds: STORY52_RECIPE_IDS,
  recipeStatus: STORY52_RECIPE_STATUS,
  cookingRules: STORY52_COOKING_RULES,
  firstOrder: STORY52_FIRST_ORDER,
  initialOrderRecipeIds: STORY52_COURSE_INITIAL_ORDER_RECIPE_IDS,
  orderCourseSamples: STORY52_ORDER_COURSE_SAMPLES,
  orderCourseStatus: STORY52_ORDER_COURSE_STATUS,
  crateIngredients: STORY52_CRATE_INGREDIENTS,
  stations: STORY52_STATIONS_DEV,
  stationCollisionBoxesDev: STORY52_STATION_COLLISION_BOXES_DEV,
  wallCollisionBoxesDev: STORY52_WALL_COLLISION_BOXES_DEV,
  collisionBoxesDev: STORY52_COLLISION_BOXES_DEV,
  floorRectsDev: STORY52_FLOOR_RECTS_DEV,
  movementBoundsDev: STORY52_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY52_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY52_VIEW_BOUNDS_DEV,
  spawnPosesDev: STORY52_SPAWN_POSES_DEV,
  initialContainerIdsDev: STORY52_INITIAL_CONTAINER_IDS_DEV,
  timerPolicy: STORY52_TIMER_POLICY,
  servingPolicy: STORY52_SERVING_POLICY,
  washingPolicy: STORY52_WASHING_POLICY,
  hazardPolicy: STORY52_HAZARD_POLICY,
  readiness: STORY52_COURSE_READINESS
} as const;
