/**
 * Authored development course layout for Story 2-2 ("스토리 2-2 · 하늘 위의 파스타 주방"),
 * consuming shared deck geometry and prep Z motion from `Story22KitchenLayout.ts` and Stage 23
 * final reference observations (middle prep basket Z oscillation + fixed serve & cook baskets,
 * cook NW extinguisher stand, clean plate return assumption). All metrics & timings are `_DEV`.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY22_COOK_DECK_DEV,
  STORY22_COURSE_ID,
  STORY22_EXTINGUISHER_STAND_ID,
  STORY22_GRID_STEP_DEV,
  STORY22_MOVEMENT_BOUNDS_DEV,
  STORY22_PLATE_RETURN_ID,
  STORY22_PREP_DECK_DEV,
  STORY22_PREP_Z_MOTION_DEV,
  STORY22_RECIPE_IDS,
  STORY22_SERVE_DECK_DEV,
  STORY22_STATION_MODEL_TARGET_XZ_DEV,
  STORY22_VIEW_BOUNDS_DEV,
  type Story22DeckPose,
  type Story22DeckPoses,
  type Story22DeckZone
} from './Story22KitchenLayout';

export {
  STORY22_COOK_DECK_DEV,
  STORY22_COURSE_ID,
  STORY22_EXTINGUISHER_STAND_ID,
  STORY22_GRID_STEP_DEV,
  STORY22_MOVEMENT_BOUNDS_DEV,
  STORY22_PLATE_RETURN_ID,
  STORY22_PREP_DECK_DEV,
  STORY22_PREP_Z_MOTION_DEV,
  STORY22_RECIPE_IDS,
  STORY22_SERVE_DECK_DEV,
  STORY22_STATION_MODEL_TARGET_XZ_DEV,
  STORY22_VIEW_BOUNDS_DEV,
  type Story22DeckPose,
  type Story22DeckPoses,
  type Story22DeckZone
};

export const STORY22_EXTINGUISHER_STAND_LOCAL_XZ_DEV: readonly [number, number] = [-0.7, -1.4];
export const STORY22_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [
  Number((STORY22_COOK_DECK_DEV.x + STORY22_EXTINGUISHER_STAND_LOCAL_XZ_DEV[0]).toFixed(4)),
  Number((STORY22_COOK_DECK_DEV.z + STORY22_EXTINGUISHER_STAND_LOCAL_XZ_DEV[1]).toFixed(4))
];
export const STORY22_SERVE_BURNER_LOCAL_XZ_DEV: readonly [number, number] = [0.55, -1.05];
export const STORY22_COOK_BURNER_LOCAL_XZ_DEV: readonly [number, number] = [0, 0];

const STATION_HALF = STORY22_GRID_STEP_DEV * 0.5;
const BURNER_HALF = 0.22;
const SERVE_HALF_X = STORY22_SERVE_DECK_DEV.width * 0.5;
const SERVE_HALF_Z = STORY22_SERVE_DECK_DEV.depth * 0.5;
const PREP_HALF_X = STORY22_PREP_DECK_DEV.width * 0.5;
const PREP_HALF_Z = STORY22_PREP_DECK_DEV.depth * 0.5;
const COOK_HALF_X = STORY22_COOK_DECK_DEV.width * 0.5;
const COOK_HALF_Z = STORY22_COOK_DECK_DEV.depth * 0.5;
const WALK_SKY_EDGE_INSET_DEV = 0.2;
const FLOOR_PLANK_LAND_INSET_DEV = 0.08;
const CHEF_COLLIDER_RADIUS = 0.3;

export interface Story22LocalStationSpec {
  readonly stationId: string;
  readonly zone: Story22DeckZone;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly localX: number;
  readonly localZ: number;
  readonly workY: number;
  readonly rotationY?: number;
  readonly colliderHalfX?: number;
  readonly colliderHalfZ?: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function localSpec(
  stationId: string,
  zone: Story22DeckZone,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  localX: number,
  localZ: number,
  rotationY = 0,
  options?: {
    readonly colliderHalfX?: number;
    readonly colliderHalfZ?: number;
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  }
): Story22LocalStationSpec {
  const workY =
    simKind === 'hob'
      ? 0.864
      : simKind === 'serving_station'
        ? 0.869
        : simKind === 'counter'
          ? 0.8
          : 0.84;
  return {
    stationId,
    zone,
    labelKo,
    simKind,
    equipmentKey,
    localX,
    localZ,
    workY,
    rotationY,
    ...(options?.colliderHalfX !== undefined ? { colliderHalfX: options.colliderHalfX } : {}),
    ...(options?.colliderHalfZ !== undefined ? { colliderHalfZ: options.colliderHalfZ } : {}),
    ...(options?.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

/** Left fixed serve basket (`4x4`, center `(-4.2, 0.7)`): outer left serving pass + bottom beef/pasta row. */
export const STORY22_SERVE_LOCAL_SPECS: readonly Story22LocalStationSpec[] = [
  localSpec('s22_serve_corner_nw', 'serve', '좌측 상단 작업대', 'counter', 'counter', -1.05, -1.05, Math.PI / 2),
  localSpec('s22_serving', 'serve', '배식대', 'serving_station', 'serving', -1.05, 0, Math.PI / 2, {
    colliderHalfZ: STORY22_GRID_STEP_DEV
  }),
  localSpec('s22_serve_corner_sw', 'serve', '좌측 하단 작업대', 'counter', 'counter', -1.05, 1.05, Math.PI / 2),
  localSpec('s22_crate_beef', 'serve', '소고기 상자', 'ingredient_crate', 'crate', -0.35, 1.05, Math.PI, {
    defaultCrateIngredientId: 'beef'
  }),
  localSpec('s22_serve_counter_b', 'serve', '작업대', 'counter', 'counter', 0.35, 1.05, Math.PI),
  localSpec('s22_crate_pasta', 'serve', '파스타 면 상자', 'ingredient_crate', 'crate', 1.05, 1.05, Math.PI, {
    defaultCrateIngredientId: 'pasta'
  })
];

/** Center moving prep basket (`4x4`, oscillates along Z): top 4-tile boards & counters, bottom 4-tile shrimp/fish crates & counters. */
export const STORY22_PREP_LOCAL_SPECS: readonly Story22LocalStationSpec[] = [
  localSpec('s22_board_1', 'prep', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', -1.05, -1.05, 0),
  localSpec('s22_prep_top_1', 'prep', '작업대', 'counter', 'counter', -0.35, -1.05, 0),
  localSpec('s22_prep_top_2', 'prep', '작업대', 'counter', 'counter', 0.35, -1.05, 0),
  localSpec('s22_board_2', 'prep', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', 1.05, -1.05, 0),
  localSpec('s22_crate_shrimp', 'prep', '새우 상자', 'ingredient_crate', 'crate', -1.05, 1.05, Math.PI, {
    defaultCrateIngredientId: 'shrimp'
  }),
  localSpec('s22_prep_bot_1', 'prep', '작업대', 'counter', 'counter', -0.35, 1.05, Math.PI),
  localSpec('s22_prep_bot_2', 'prep', '작업대', 'counter', 'counter', 0.35, 1.05, Math.PI),
  localSpec('s22_crate_fish', 'prep', '생선 상자', 'ingredient_crate', 'crate', 1.05, 1.05, Math.PI, {
    defaultCrateIngredientId: 'fish'
  })
];

/** Right fixed cook basket (`7x7`, center `(2.45, -0.35)`): NW L-bank (extinguisher, plate 1, pot 1, pan 1, return) & SE L-bank (pot 2, plate 3, blank, trash, pan 2, plate 2, pan 3). */
export const STORY22_COOK_LOCAL_SPECS: readonly Story22LocalStationSpec[] = [
  // NW L top horizontal arm (`localZ = -1.4`, left to right: corner -> extinguisher -> plate 1 -> pot 1)
  localSpec('s22_cook_nw_corner', 'cook', '작업대', 'counter', 'counter', -1.4, -1.4, 0),
  localSpec(
    STORY22_EXTINGUISHER_STAND_ID,
    'cook',
    '소화기 거치대',
    'counter',
    'counter',
    STORY22_EXTINGUISHER_STAND_LOCAL_XZ_DEV[0],
    STORY22_EXTINGUISHER_STAND_LOCAL_XZ_DEV[1],
    0
  ),
  localSpec('s22_cook_plate_1', 'cook', '접시 작업대 1', 'counter', 'counter', 0, -1.4, 0, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  localSpec('s22_hob_pot_1', 'cook', '냄비 화구 1 (삶기)', 'hob', 'hob', 0.7, -1.4, 0, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  // NW L left vertical leg (`localX = -1.4`: pan 1 -> plate return)
  localSpec('s22_hob_pan_1', 'cook', '팬 화구 1 (볶기)', 'hob', 'pan_hob', -1.4, -0.7, Math.PI / 2, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  localSpec(STORY22_PLATE_RETURN_ID, 'cook', '접시 반환대', 'return_station', 'return', -1.4, 0, Math.PI / 2),

  // SE L bottom horizontal arm (`localZ = +1.4`, left to right: pot 2 -> plate 3 -> blank -> trash corner)
  localSpec('s22_hob_pot_2', 'cook', '냄비 화구 2 (삶기)', 'hob', 'hob', -0.7, 1.4, Math.PI, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  localSpec('s22_cook_plate_3', 'cook', '접시 작업대 3', 'counter', 'counter', 0, 1.4, Math.PI, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  localSpec('s22_cook_se_blank', 'cook', '작업대', 'counter', 'counter', 0.7, 1.4, Math.PI),
  localSpec('s22_trash', 'cook', '쓰레기통 (폐기)', 'trash_bin', 'counter', 1.4, 1.4, -Math.PI / 2),

  // SE L right vertical leg (`localX = +1.4`, top to bottom: pan 2 -> plate 2 -> pan 3 -> trash corner)
  localSpec('s22_hob_pan_2', 'cook', '팬 화구 2 (볶기)', 'hob', 'pan_hob', 1.4, -0.7, -Math.PI / 2, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  localSpec('s22_cook_plate_2', 'cook', '접시 작업대 2', 'counter', 'counter', 1.4, 0, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),
  localSpec('s22_hob_pan_3', 'cook', '팬 화구 3 (볶기)', 'hob', 'pan_hob', 1.4, 0.7, -Math.PI / 2, {
    initialContainer: { containerId: 'pan_3', kind: 'pan' }
  })
];

function materializeSpec(
  spec: Story22LocalStationSpec,
  origin: Story22DeckPose
): Kitchen34StationPlacement {
  const x = Number((origin.x + spec.localX).toFixed(4));
  const z = Number((origin.z + spec.localZ).toFixed(4));
  const position: Vec3Tuple = [x, 0, z];
  const workPoint: Vec3Tuple = [x, spec.workY, z];
  return {
    stationId: spec.stationId,
    labelKo: spec.labelKo,
    simKind: spec.simKind,
    equipmentKey: spec.equipmentKey,
    position,
    workPoint,
    rotationY: spec.rotationY ?? 0,
    ...(spec.defaultCrateIngredientId
      ? { defaultCrateIngredientId: spec.defaultCrateIngredientId }
      : {}),
    ...(spec.initialContainer ? { initialContainer: spec.initialContainer } : {})
  };
}

export function story22PrepStationsAt(prepPose: Story22DeckPose): Kitchen34StationPlacement[] {
  return STORY22_PREP_LOCAL_SPECS.map((s) => materializeSpec(s, prepPose));
}

export function story22CourseInteractiveStationsAt(
  poses: Story22DeckPoses
): Kitchen34StationPlacement[] {
  return [
    ...STORY22_SERVE_LOCAL_SPECS.map((s) => materializeSpec(s, poses.serve)),
    ...STORY22_PREP_LOCAL_SPECS.map((s) => materializeSpec(s, poses.prep)),
    ...STORY22_COOK_LOCAL_SPECS.map((s) => materializeSpec(s, poses.cook))
  ];
}

function specColliderBox(spec: Story22LocalStationSpec, origin: Story22DeckPose): StaticBoxXZ {
  const cx = origin.x + spec.localX;
  const cz = origin.z + spec.localZ;
  const halfX = spec.colliderHalfX ?? STATION_HALF;
  const halfZ = spec.colliderHalfZ ?? STATION_HALF;
  return {
    id: spec.stationId,
    minX: Number((cx - halfX).toFixed(4)),
    maxX: Number((cx + halfX).toFixed(4)),
    minZ: Number((cz - halfZ).toFixed(4)),
    maxZ: Number((cz + halfZ).toFixed(4))
  };
}

export function story22CourseColliders(poses: Story22DeckPoses): StaticBoxXZ[] {
  const boxes: StaticBoxXZ[] = [
    ...STORY22_SERVE_LOCAL_SPECS.map((s) => specColliderBox(s, poses.serve)),
    ...STORY22_PREP_LOCAL_SPECS.map((s) => specColliderBox(s, poses.prep)),
    ...STORY22_COOK_LOCAL_SPECS.map((s) => specColliderBox(s, poses.cook))
  ];

  // Hot-air balloon burners are obstacles separate from cooking fires.
  boxes.push({
    id: 's22_serve_burner',
    minX: Number((poses.serve.x + STORY22_SERVE_BURNER_LOCAL_XZ_DEV[0] - BURNER_HALF).toFixed(4)),
    maxX: Number((poses.serve.x + STORY22_SERVE_BURNER_LOCAL_XZ_DEV[0] + BURNER_HALF).toFixed(4)),
    minZ: Number((poses.serve.z + STORY22_SERVE_BURNER_LOCAL_XZ_DEV[1] - BURNER_HALF).toFixed(4)),
    maxZ: Number((poses.serve.z + STORY22_SERVE_BURNER_LOCAL_XZ_DEV[1] + BURNER_HALF).toFixed(4))
  });
  boxes.push({
    id: 's22_cook_burner',
    minX: Number((poses.cook.x + STORY22_COOK_BURNER_LOCAL_XZ_DEV[0] - BURNER_HALF).toFixed(4)),
    maxX: Number((poses.cook.x + STORY22_COOK_BURNER_LOCAL_XZ_DEV[0] + BURNER_HALF).toFixed(4)),
    minZ: Number((poses.cook.z + STORY22_COOK_BURNER_LOCAL_XZ_DEV[1] - BURNER_HALF).toFixed(4)),
    maxZ: Number((poses.cook.z + STORY22_COOK_BURNER_LOCAL_XZ_DEV[1] + BURNER_HALF).toFixed(4))
  });
  return boxes;
}

/** True when planar coordinates belong to the middle moving prep basket (for rider/floor carry). */
export function isOnStory22PrepDeck(
  x: number,
  z: number,
  poses: Story22DeckPoses
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const minX = poses.prep.x - PREP_HALF_X;
  const maxX = poses.prep.x + PREP_HALF_X;
  return x > minX && x < maxX && Math.abs(z - poses.prep.z) <= PREP_HALF_Z;
}

function isInsideServePlanks(x: number, z: number, pose: Story22DeckPose, inset: number): boolean {
  return Math.abs(x - pose.x) <= SERVE_HALF_X - inset && Math.abs(z - pose.z) <= SERVE_HALF_Z - inset;
}

function isInsidePrepPlanks(x: number, z: number, pose: Story22DeckPose, inset: number): boolean {
  return Math.abs(x - pose.x) <= PREP_HALF_X - inset && Math.abs(z - pose.z) <= PREP_HALF_Z - inset;
}

function isInsideCookPlanks(x: number, z: number, pose: Story22DeckPose, inset: number): boolean {
  return Math.abs(x - pose.x) <= COOK_HALF_X - inset && Math.abs(z - pose.z) <= COOK_HALF_Z - inset;
}

/**
 * Walkable rule across the 3 adjacent gondolas: empty sky within view bounds is unwalkable, while
 * chefs cross cleanly across live Z-overlaps at both the serve<->prep and prep<->cook seams.
 */
export function isStory22CourseWalkable(
  x: number,
  z: number,
  poses: Story22DeckPoses
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const inset = WALK_SKY_EDGE_INSET_DEV;
  if (
    isInsideServePlanks(x, z, poses.serve, inset) ||
    isInsidePrepPlanks(x, z, poses.prep, inset) ||
    isInsideCookPlanks(x, z, poses.cook, inset)
  ) {
    return true;
  }

  const servePrepSeamX = poses.serve.x + SERVE_HALF_X;
  if (
    Math.abs(x - servePrepSeamX) <= inset + 0.02 &&
    z >= Math.max(poses.serve.z - SERVE_HALF_Z, poses.prep.z - PREP_HALF_Z) + inset &&
    z <= Math.min(poses.serve.z + SERVE_HALF_Z, poses.prep.z + PREP_HALF_Z) - inset
  ) {
    return true;
  }

  const prepCookSeamX = poses.cook.x - COOK_HALF_X;
  if (
    Math.abs(x - prepCookSeamX) <= inset + 0.02 &&
    z >= Math.max(poses.prep.z - PREP_HALF_Z, poses.cook.z - COOK_HALF_Z) + inset &&
    z <= Math.min(poses.prep.z + PREP_HALF_Z, poses.cook.z + COOK_HALF_Z) - inset
  ) {
    return true;
  }

  return false;
}

export function sampleStory22FloorPlankZone(
  x: number,
  z: number,
  poses: Story22DeckPoses
): Story22DeckZone | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (isInsidePrepPlanks(x, z, poses.prep, FLOOR_PLANK_LAND_INSET_DEV)) return 'prep';
  if (isInsideServePlanks(x, z, poses.serve, FLOOR_PLANK_LAND_INSET_DEV)) return 'serve';
  if (isInsideCookPlanks(x, z, poses.cook, FLOOR_PLANK_LAND_INSET_DEV)) return 'cook';
  return null;
}

/**
 * Resolves any overlap if moving prep counters graze a chef standing right along a seam on serve/cook.
 */
export function resolveStory22SeamPush(
  pose: IslandPlanarPose,
  poses: Story22DeckPoses
): IslandPlanarPose | null {
  if (isOnStory22PrepDeck(pose.x, pose.z, poses)) {
    return null;
  }
  const prepBoxes = STORY22_PREP_LOCAL_SPECS.map((s) => specColliderBox(s, poses.prep));
  let hitBox: StaticBoxXZ | null = null;
  for (const box of prepBoxes) {
    const cx = Math.max(box.minX, Math.min(pose.x, box.maxX));
    const cz = Math.max(box.minZ, Math.min(pose.z, box.maxZ));
    if (Math.hypot(pose.x - cx, pose.z - cz) < CHEF_COLLIDER_RADIUS - 1e-4) {
      hitBox = box;
      break;
    }
  }
  if (!hitBox) return null;

  const seamSafeLeft = poses.serve.x + SERVE_HALF_X - CHEF_COLLIDER_RADIUS - 0.02;
  const seamSafeRight = poses.cook.x - COOK_HALF_X + CHEF_COLLIDER_RADIUS + 0.02;
  const candidates: ReadonlyArray<readonly [number, number]> =
    pose.x <= poses.prep.x
      ? [
          [seamSafeLeft, pose.z],
          [seamSafeLeft, hitBox.minZ - CHEF_COLLIDER_RADIUS - 0.02],
          [seamSafeLeft, hitBox.maxZ + CHEF_COLLIDER_RADIUS + 0.02]
        ]
      : [
          [seamSafeRight, pose.z],
          [seamSafeRight, hitBox.minZ - CHEF_COLLIDER_RADIUS - 0.02],
          [seamSafeRight, hitBox.maxZ + CHEF_COLLIDER_RADIUS + 0.02]
        ];
  for (const [cx, cz] of candidates) {
    if (isStory22CourseWalkable(cx, cz, poses)) {
      return { x: cx, z: cz, yaw: pose.yaw };
    }
  }
  return null;
}

/** READY spawns match 00:05 PNG: chef_1 on serve deck near beef crate, chef_2 on cook deck left/south of center burner. */
export function getStory22CourseSpawnPose(
  actorId: string,
  poses: Story22DeckPoses
): IslandPlanarPose {
  if (actorId === 'chef_2') {
    return {
      x: Number((poses.cook.x - 0.65).toFixed(4)),
      z: Number((poses.cook.z + 0.4).toFixed(4)),
      yaw: 0
    };
  }
  return {
    x: Number((poses.serve.x - 0.3).toFixed(4)),
    z: Number((poses.serve.z + 0.2).toFixed(4)),
    yaw: 0
  };
}
