import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY53_BOARD_IDS,
  STORY53_COURSE_ID,
  STORY53_COURSE_TITLE_KO,
  STORY53_CRATE_INGREDIENTS,
  STORY53_CRATE_INGREDIENT_STATUS,
  STORY53_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY53_EXTINGUISHER_STAND_ID,
  STORY53_FIXED_STATION_SLOTS_DEV,
  STORY53_FLOOR_RECTS_DEV,
  STORY53_GEOMETRY_STATUS,
  STORY53_INITIAL_CONTAINER_IDS,
  STORY53_INITIAL_ORDER_RECIPE_IDS_DEV,
  STORY53_INITIAL_PAN_COUNT_OBSERVED,
  STORY53_INITIAL_PLATE_COUNT_OBSERVED,
  STORY53_INITIAL_POT_COUNT_OBSERVED,
  STORY53_MOVEMENT_BOUNDS_DEV,
  STORY53_MOVING_SURFACES_DEV,
  STORY53_PAN_HOB_IDS,
  STORY53_PLATE_RETURN_ID,
  STORY53_PLATE_STACK_STATUS,
  STORY53_PLATFORM_CONTROL_POLICY_DEV,
  STORY53_PLATFORM_DOCKED_OFFSETS_DEV,
  STORY53_PLATFORM_ISLAND_SLOTS_DEV,
  STORY53_PLATFORM_JOYSTICK_STATION_ID,
  STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV,
  STORY53_POT_HOB_IDS,
  STORY53_RECIPE_IDS,
  STORY53_RECIPE_STATUS,
  STORY53_ROOM_BOUNDS_DEV,
  STORY53_ROUND_DURATION_SECONDS_DEV,
  STORY53_SERVING_STATION_ID,
  STORY53_SINK_ID,
  STORY53_SOURCE_METADATA,
  STORY53_SPAWN_POSES_DEV,
  STORY53_SPAWN_STATUS,
  STORY53_STAR_THRESHOLDS_2P_OBSERVED,
  STORY53_THROW_BOUNDS_DEV,
  STORY53_TRASH_ID,
  STORY53_VIEW_BOUNDS_DEV,
  getStory53SpawnPose,
  isStory53PointWalkable,
  story53ClampPlatformOffset,
  type Story53FixedStationSlotDev,
  type Story53PlatformIslandSlotDev,
  type Story53PlatformOffsetDev,
  type Story53StationRole
} from './Story53KitchenLayout';

export * from './Story53KitchenLayout';

const INGREDIENT_LABELS: Readonly<Record<string, string>> = {
  tortilla: '토르티야',
  rice: '쌀',
  beef: '소고기',
  chicken: '닭고기',
  mushroom: '버섯'
};

const REGION_LABELS: Readonly<Record<Story53FixedStationSlotDev['wall'], string>> = {
  northWall: '북쪽',
  westWall: '서쪽',
  southWall: '남쪽',
  eastWall: '동쪽'
};

export const STORY53_PROTEIN_IDS = ['beef', 'chicken', 'mushroom'] as const;

export interface Story53BurritoVariantRule {
  readonly recipeId: string;
  readonly labelKo: string;
  readonly proteinId: (typeof STORY53_PROTEIN_IDS)[number];
  readonly ticketEvidence: string;
}

export const STORY53_COOKING_RULES = {
  mandatoryBaseIngredients: ['tortilla', 'rice'] as const,
  mandatoryProteinChoices: STORY53_PROTEIN_IDS,
  requiredProcesses: ['boil_rice', 'chop_protein', 'pan_cook_protein'] as const,
  boardStationCount: STORY53_BOARD_IDS.length,
  potStationCount: STORY53_POT_HOB_IDS.length,
  panStationCount: STORY53_PAN_HOB_IDS.length,
  ticketSubIconLegend: {
    tortilla: '토르티야, 준비 없음',
    rice_pot: '쌀은 냄비에 넣어 익힌다',
    protein_pan_and_steam: '소고기/닭고기/버섯은 도마에서 손질한 뒤 팬에 익힌다'
  },
  platingRule: '익힌 밥, 손질해 팬에 익힌 단백질, 토르티야를 깨끗한 접시에 조립한 뒤 동쪽 배식 창구로 가져간다',
  variantRules: [
    {
      recipeId: 'base.burrito.beef',
      labelKo: '소고기 부리토',
      proteinId: 'beef',
      ticketEvidence: '2P HUD에서 소고기 부리토 티켓 확인'
    },
    {
      recipeId: 'base.burrito.chicken',
      labelKo: '닭고기 부리토',
      proteinId: 'chicken',
      ticketEvidence: '2P HUD에서 닭고기 부리토 티켓 확인'
    },
    {
      recipeId: 'base.burrito.mushroom',
      labelKo: '버섯 부리토',
      proteinId: 'mushroom',
      ticketEvidence: '2P HUD에서 버섯 부리토 티켓 확인'
    }
  ] as readonly Story53BurritoVariantRule[],
  rulesModule: 'Story53KitchenRules.ts',
  hostWiring: 'pending_integration',
  status:
    '부리토는 토르티야 + 익힌 쌀 + 팬에 익힌 손질 단백질이다. 쌀은 냄비에서만 익고, 소고기/닭고기/버섯은 도마에서 손질한 뒤 팬에서 익힌다. 토르티야는 준비 과정이 없다. 공유 엔진의 base.burrito.* 레시피는 변경하지 않는다.' as const
} as const;

export interface Story53OrderCourseSample {
  readonly sampleId: string;
  readonly videoTimeSeconds: number;
  readonly inGameTimer: string;
  readonly score: number;
  readonly tipMultiplier: number;
  readonly ticketRecipeIds: readonly string[];
  readonly frameFiles: readonly string[];
  readonly note: string;
}

export const STORY53_FIRST_ORDER = {
  recipeId: 'base.burrito.beef',
  ticketIngredientIds: ['tortilla', 'rice', 'beef'] as const,
  videoTimeSeconds: 10,
  inGameTimer: '03:56',
  score: 0,
  frameFiles: ['t010.jpg'] as const,
  status:
    'kYxclumZgRc 2P 4성 영상의 03:56 첫 주문 바는 소고기 부리토와 버섯 부리토 두 장이다.' as const
} as const;

export const STORY53_COURSE_INITIAL_ORDER_RECIPE_IDS = [
  'base.burrito.beef',
  'base.burrito.mushroom'
] as const;

export const STORY53_ALTERNATE_OPENING_ORDER_RECIPE_IDS = STORY53_INITIAL_ORDER_RECIPE_IDS_DEV;

export const STORY53_ORDER_COURSE_SAMPLES: readonly Story53OrderCourseSample[] = [
  {
    sampleId: 's53_course_round_start',
    videoTimeSeconds: 10,
    inGameTimer: '03:56',
    score: 0,
    tipMultiplier: 0,
    ticketRecipeIds: ['base.burrito.beef', 'base.burrito.mushroom'],
    frameFiles: ['t010.jpg'],
    note: '라운드 시작. 소고기와 버섯 두 장.'
  },
  {
    sampleId: 's53_course_03_46',
    videoTimeSeconds: 20,
    inGameTimer: '03:46',
    score: 0,
    tipMultiplier: 0,
    ticketRecipeIds: ['base.burrito.beef', 'base.burrito.mushroom', 'base.burrito.chicken'],
    frameFiles: ['t020.jpg'],
    note: '세 번째 티켓으로 닭고기 부리토가 추가된다.'
  },
  {
    sampleId: 's53_course_03_36',
    videoTimeSeconds: 30,
    inGameTimer: '03:36',
    score: 0,
    tipMultiplier: 0,
    ticketRecipeIds: [
      'base.burrito.beef',
      'base.burrito.mushroom',
      'base.burrito.chicken',
      'base.burrito.mushroom'
    ],
    frameFiles: ['t030.jpg'],
    note: '네 번째 티켓은 버섯 부리토다.'
  },
  {
    sampleId: 's53_course_03_06',
    videoTimeSeconds: 60,
    inGameTimer: '03:06',
    score: 266,
    tipMultiplier: 3,
    ticketRecipeIds: ['base.burrito.mushroom', 'base.burrito.chicken', 'base.burrito.beef'],
    frameFiles: ['t060.jpg'],
    note: '초반 주문을 처리한 뒤 버섯/닭고기/소고기 세 장이 남아 있다.'
  }
] as const;

export const STORY53_ORDER_COURSE_STATUS =
  'kYxclumZgRc 2P 4성 영상 기준 시작 주문은 [소고기, 버섯]이고 03:46에 닭고기, 03:36에 버섯이 추가된다. 다른 2P 캡처는 시작 주문이 시드에 따라 달라짐을 보여 주므로 이 코스의 초기 두 장은 시작 캡처 하나를 고정한 것이며 전체 주문 순환을 관측한 것이 아니다.' as const;

function story53SimKind(role: Story53StationRole): Kitchen34StationPlacement['simKind'] {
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

function story53EquipmentKey(
  role: Story53StationRole,
  initialContainer?: Story53FixedStationSlotDev['initialContainer']
): Kitchen34StationPlacement['equipmentKey'] {
  switch (role) {
    case 'serving_station':
      return 'serving';
    case 'hob':
      return initialContainer?.kind === 'pan' ? 'pan_hob' : 'hob';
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

function story53WorkY(simKind: Kitchen34StationPlacement['simKind']): number {
  switch (simKind) {
    case 'hob':
      return 0.864;
    case 'serving_station':
      return 0.869;
    case 'chopping_board':
    case 'return_station':
      return 0.84;
    case 'sink':
    case 'trash_bin':
      return 0.82;
    default:
      return 0.8;
  }
}

function story53FixedLabel(slot: Story53FixedStationSlotDev): string {
  const region = REGION_LABELS[slot.wall];
  switch (slot.role) {
    case 'serving_station':
      return '동쪽 배식 창구';
    case 'hob':
      return slot.initialContainer?.kind === 'pan' ? `${region} 팬 화구` : `${region} 냄비 화구`;
    case 'chopping_board':
      return `${region} 도마`;
    case 'crate':
      return `${INGREDIENT_LABELS[slot.crateIngredient ?? ''] ?? '재료'} 상자`;
    case 'sink':
      return '북쪽 싱크대';
    case 'dirty_plate_return':
      return '동쪽 접시 반환대';
    case 'trash_bin':
      return '동쪽 쓰레기통';
    case 'extinguisher_counter':
      return '동쪽 소화기 거치대';
    default:
      return `${region} 작업대`;
  }
}

function story53PlatformLabel(slot: Story53PlatformIslandSlotDev): string {
  return slot.role === 'platform_joystick_console' ? '중앙 조이스틱' : '중앙 작업대';
}

function story53InitialContainer(
  slot: Story53FixedStationSlotDev
): Kitchen34StationPlacement['initialContainer'] {
  const container = slot.initialContainer;
  if (!container || container.kind === 'extinguisher') return undefined;
  return { containerId: container.containerId, kind: container.kind };
}

function story53FixedStation(slot: Story53FixedStationSlotDev): Kitchen34StationPlacement {
  const simKind = story53SimKind(slot.role);
  const [workX, workZ] = slot.workPointXZ;
  const initialContainer = story53InitialContainer(slot);
  const position: Vec3Tuple = [slot.x, slot.y, slot.z];
  const workPoint: Vec3Tuple = [workX, story53WorkY(simKind), workZ];
  return {
    stationId: slot.stationId,
    labelKo: story53FixedLabel(slot),
    simKind,
    equipmentKey: story53EquipmentKey(slot.role, slot.initialContainer),
    position,
    workPoint,
    rotationY: slot.rotationY,
    ...(slot.crateIngredient ? { defaultCrateIngredientId: slot.crateIngredient } : {}),
    ...(initialContainer ? { initialContainer } : {})
  };
}

function story53PlatformStationLocal(
  slot: Story53PlatformIslandSlotDev
): Kitchen34StationPlacement {
  const [workX, workZ] = slot.localWorkPointsXZ[0];
  const position: Vec3Tuple = [slot.localX, slot.localY, slot.localZ];
  const workPoint: Vec3Tuple = [workX, story53WorkY('counter'), workZ];
  return {
    stationId: slot.stationId,
    labelKo: story53PlatformLabel(slot),
    simKind: 'counter',
    equipmentKey: 'counter',
    position,
    workPoint,
    rotationY: slot.rotationY
  };
}

function story53OffsetStation(
  station: Kitchen34StationPlacement,
  offset: Story53PlatformOffsetDev
): Kitchen34StationPlacement {
  const position: Vec3Tuple = [
    station.position[0] + offset.x,
    station.position[1],
    station.position[2] + offset.z
  ];
  const workPoint: Vec3Tuple = [
    station.workPoint[0] + offset.x,
    station.workPoint[1],
    station.workPoint[2] + offset.z
  ];
  return { ...station, position, workPoint };
}

export const STORY53_INITIAL_PLATFORM_OFFSET_DEV: Story53PlatformOffsetDev = {
  x: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.initialOffsetX,
  z: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.initialOffsetZ
};

export const STORY53_FIXED_STATIONS_DEV: readonly Kitchen34StationPlacement[] =
  STORY53_FIXED_STATION_SLOTS_DEV.map(story53FixedStation);

export const STORY53_PLATFORM_STATIONS_LOCAL_DEV: readonly Kitchen34StationPlacement[] =
  STORY53_PLATFORM_ISLAND_SLOTS_DEV.map(story53PlatformStationLocal);

export function story53PlatformStationsAt(
  offset: Story53PlatformOffsetDev = STORY53_INITIAL_PLATFORM_OFFSET_DEV
): readonly Kitchen34StationPlacement[] {
  const clamped = story53ClampPlatformOffset(offset);
  return STORY53_PLATFORM_STATIONS_LOCAL_DEV.map((station) =>
    story53OffsetStation(station, clamped)
  );
}

export const STORY53_PLATFORM_STATIONS_DEV: readonly Kitchen34StationPlacement[] =
  story53PlatformStationsAt(STORY53_INITIAL_PLATFORM_OFFSET_DEV);

export const STORY53_STATIONS_DEV: readonly Kitchen34StationPlacement[] = [
  ...STORY53_FIXED_STATIONS_DEV,
  ...STORY53_PLATFORM_STATIONS_DEV
];

function story53FixedStationCollider(slot: Story53FixedStationSlotDev): StaticBoxXZ {
  const [halfX, halfZ] = STORY53_DOUBLE_SPAN_STATION_HALF_XZ_DEV[slot.stationId] ?? [
    (slot.spanCellsXZ[0] * 0.7) / 2,
    (slot.spanCellsXZ[1] * 0.7) / 2
  ];
  return {
    id: slot.stationId,
    minX: Number((slot.x - halfX).toFixed(4)),
    maxX: Number((slot.x + halfX).toFixed(4)),
    minZ: Number((slot.z - halfZ).toFixed(4)),
    maxZ: Number((slot.z + halfZ).toFixed(4))
  };
}

export const STORY53_FIXED_STATION_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] =
  STORY53_FIXED_STATION_SLOTS_DEV.map(story53FixedStationCollider);

export const STORY53_WALL_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  {
    id: 's53_wall_north',
    minX: STORY53_ROOM_BOUNDS_DEV.minX,
    maxX: STORY53_ROOM_BOUNDS_DEV.maxX,
    minZ: STORY53_ROOM_BOUNDS_DEV.minZ,
    maxZ: STORY53_MOVEMENT_BOUNDS_DEV.minZ
  },
  {
    id: 's53_wall_south',
    minX: STORY53_ROOM_BOUNDS_DEV.minX,
    maxX: STORY53_ROOM_BOUNDS_DEV.maxX,
    minZ: STORY53_MOVEMENT_BOUNDS_DEV.maxZ,
    maxZ: STORY53_ROOM_BOUNDS_DEV.maxZ
  },
  {
    id: 's53_wall_west',
    minX: STORY53_ROOM_BOUNDS_DEV.minX,
    maxX: STORY53_MOVEMENT_BOUNDS_DEV.minX,
    minZ: STORY53_MOVEMENT_BOUNDS_DEV.minZ,
    maxZ: STORY53_MOVEMENT_BOUNDS_DEV.maxZ
  },
  {
    id: 's53_wall_east',
    minX: STORY53_MOVEMENT_BOUNDS_DEV.maxX,
    maxX: STORY53_ROOM_BOUNDS_DEV.maxX,
    minZ: STORY53_MOVEMENT_BOUNDS_DEV.minZ,
    maxZ: STORY53_MOVEMENT_BOUNDS_DEV.maxZ
  }
] as const;

export const STORY53_COLLISION_BOXES_DEV: readonly StaticBoxXZ[] = [
  ...STORY53_FIXED_STATION_COLLISION_BOXES_DEV,
  ...STORY53_WALL_COLLISION_BOXES_DEV
];

export function isStory53CourseWalkable(x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (
    x < STORY53_MOVEMENT_BOUNDS_DEV.minX ||
    x > STORY53_MOVEMENT_BOUNDS_DEV.maxX ||
    z < STORY53_MOVEMENT_BOUNDS_DEV.minZ ||
    z > STORY53_MOVEMENT_BOUNDS_DEV.maxZ
  ) {
    return false;
  }
  return isStory53PointWalkable(x, z);
}

export function getStory53CourseSpawnPose(actorId: string): IslandPlanarPose {
  const pose = getStory53SpawnPose(actorId);
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

export const STORY53_COURSE_INITIAL_CONTAINER_IDS_DEV = STORY53_INITIAL_CONTAINER_IDS;

export const STORY53_TIMER_POLICY_DEV = {
  durationSeconds: STORY53_ROUND_DURATION_SECONDS_DEV,
  startRule: 'countdown_from_go_dev',
  observedSamples: [
    { videoTimeSeconds: 10, inGameTimer: '03:56', score: 0 },
    { videoTimeSeconds: 30, inGameTimer: '03:36', score: 0 },
    { videoTimeSeconds: 60, inGameTimer: '03:06', score: 266 },
    { videoTimeSeconds: 120, inGameTimer: '02:06', score: 455 }
  ],
  starThresholds2p: STORY53_STAR_THRESHOLDS_2P_OBSERVED,
  status:
    '2P 4성 영상은 04:00에서 00:00까지 240초 카운트다운을 보여 준다. GO 직후 시작 시점과 정확한 프레임은 DEV다.' as const
} as const;

export const STORY53_SERVING_POLICY_DEV = {
  stationId: STORY53_SERVING_STATION_ID,
  side: 'east',
  deliveryRule: '완성한 부리토를 접시에 담아 동쪽 배식 창구로 가져간다',
  rulesModule: 'Story53KitchenRules.ts',
  hostWiring: 'pending_integration',
  status:
    '동쪽 이중 배식 창구가 유일한 배식 지점이다. Story53KitchenRules.ts의 evaluateStory53Serve가 접시/음식/주문을 먼저 확인하고, 허용된 경우에만 공유 엔진 serveHeldDish가 최종 판정한다.' as const
} as const;

export const STORY53_WASHING_POLICY_DEV = {
  requiredObserved: true,
  sinkStationId: STORY53_SINK_ID,
  dirtyPlateReturnStationId: STORY53_PLATE_RETURN_ID,
  trashStationId: STORY53_TRASH_ID,
  extinguisherStationId: STORY53_EXTINGUISHER_STAND_ID,
  washDurationTicksDev: null,
  returnDelayTicksDev: null,
  initialPlateCount: STORY53_INITIAL_PLATE_COUNT_OBSERVED,
  initialPotCount: STORY53_INITIAL_POT_COUNT_OBSERVED,
  initialPanCount: STORY53_INITIAL_PAN_COUNT_OBSERVED,
  status:
    '북쪽 싱크대와 동쪽 접시 반환대, 쓰레기통, 소화기 거치대가 관측된다. 정확한 세척/반환 지연 틱은 DEV다.' as const
} as const;

export const STORY53_PLATFORM_POLICY_DEV = {
  platformId: STORY53_PLATFORM_CONTROL_POLICY_DEV.platformId,
  controllerStationId: STORY53_PLATFORM_JOYSTICK_STATION_ID,
  initialOffset: STORY53_INITIAL_PLATFORM_OFFSET_DEV,
  travelBounds: STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV,
  dockedOffsets: STORY53_PLATFORM_DOCKED_OFFSETS_DEV,
  controlPolicy: STORY53_PLATFORM_CONTROL_POLICY_DEV,
  movingSurfaces: STORY53_MOVING_SURFACES_DEV,
  status:
    '중앙 섬 조이스틱으로 2D 승강 플랫폼을 조작해 외곽 카운터 링에 접안한다. 플랫폼은 중앙에서 시작하고 서쪽/동쪽/북쪽/남쪽 외곽에 붙을 수 있다. 속도와 접안 판정은 DEV다.' as const
} as const;

export const STORY53_COURSE_READINESS: {
  readonly status: 'playable_dev' | 'layout_only';
  readonly missing: readonly string[];
} = {
  status: 'layout_only',
  missing: [
    'Story53PlatformRuntime host wiring in Kitchen34PlayController',
    'Story53KitchenRules.ts host wiring for board, pot, pan, plate and serve gates',
    'Story53 course registration in CampaignLevelCatalog and KitchenCampaignRound',
    'Fubuki verification'
  ]
};

export const STORY53_COURSE_METADATA = {
  courseId: STORY53_COURSE_ID,
  titleKo: STORY53_COURSE_TITLE_KO,
  source: STORY53_SOURCE_METADATA,
  recipeIds: STORY53_RECIPE_IDS,
  recipeStatus: STORY53_RECIPE_STATUS,
  cookingRules: STORY53_COOKING_RULES,
  firstOrder: STORY53_FIRST_ORDER,
  initialOrderRecipeIds: STORY53_COURSE_INITIAL_ORDER_RECIPE_IDS,
  alternateOpeningOrderRecipeIds: STORY53_ALTERNATE_OPENING_ORDER_RECIPE_IDS,
  orderCourseSamples: STORY53_ORDER_COURSE_SAMPLES,
  orderCourseStatus: STORY53_ORDER_COURSE_STATUS,
  crateIngredients: STORY53_CRATE_INGREDIENTS,
  crateIngredientStatus: STORY53_CRATE_INGREDIENT_STATUS,
  roomBoundsDev: STORY53_ROOM_BOUNDS_DEV,
  movementBoundsDev: STORY53_MOVEMENT_BOUNDS_DEV,
  throwBoundsDev: STORY53_THROW_BOUNDS_DEV,
  viewBoundsDev: STORY53_VIEW_BOUNDS_DEV,
  floorRectsDev: STORY53_FLOOR_RECTS_DEV,
  geometryStatus: STORY53_GEOMETRY_STATUS,
  initialContainerIdsDev: STORY53_COURSE_INITIAL_CONTAINER_IDS_DEV,
  initialPlateCount: STORY53_INITIAL_PLATE_COUNT_OBSERVED,
  initialPotCount: STORY53_INITIAL_POT_COUNT_OBSERVED,
  initialPanCount: STORY53_INITIAL_PAN_COUNT_OBSERVED,
  plateStackStatus: STORY53_PLATE_STACK_STATUS,
  spawnPosesDev: STORY53_SPAWN_POSES_DEV,
  spawnStatus: STORY53_SPAWN_STATUS,
  fixedStations: STORY53_FIXED_STATIONS_DEV,
  platformStationsLocal: STORY53_PLATFORM_STATIONS_LOCAL_DEV,
  platformStations: STORY53_PLATFORM_STATIONS_DEV,
  stations: STORY53_STATIONS_DEV,
  stationCollisionBoxesDev: STORY53_FIXED_STATION_COLLISION_BOXES_DEV,
  wallCollisionBoxesDev: STORY53_WALL_COLLISION_BOXES_DEV,
  collisionBoxesDev: STORY53_COLLISION_BOXES_DEV,
  timerPolicy: STORY53_TIMER_POLICY_DEV,
  servingPolicy: STORY53_SERVING_POLICY_DEV,
  washingPolicy: STORY53_WASHING_POLICY_DEV,
  platformPolicy: STORY53_PLATFORM_POLICY_DEV,
  readiness: STORY53_COURSE_READINESS
} as const;
