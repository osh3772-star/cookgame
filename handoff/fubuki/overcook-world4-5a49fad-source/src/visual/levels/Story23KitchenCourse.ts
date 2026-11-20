/**
 * Authored development course layout for Story 2-3 ("스토리 2-3 · 움직이는 전달 바구니"),
 * consuming shared deck dimensions & service basket X motion from `Story23KitchenLayout.ts`
 * and Stage 24 reference screenshots (left/right separated fixed kitchens, bottom shuttle pass,
 * 2-tile left top sink, 2-tile left serving hatch, right U-bank pans/pots/plates/trash/board/extinguisher).
 * All dimensions, timings, and positions are `_DEV` authoring values — NOT retail measurements.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY23_COURSE_ID,
  STORY23_EXTINGUISHER_STAND_ID,
  STORY23_GRID_STEP_DEV,
  STORY23_LEFT_KITCHEN_DEV,
  STORY23_MOVEMENT_BOUNDS_DEV,
  STORY23_PLATE_RETURN_ID,
  STORY23_RECIPE_IDS,
  STORY23_RIGHT_KITCHEN_DEV,
  STORY23_SERVICE_BASKET_DEV,
  STORY23_SERVICE_X_MOTION_DEV,
  STORY23_STATION_MODEL_TARGET_XZ_DEV,
  STORY23_VIEW_BOUNDS_DEV,
  type Story23StationZone
} from './Story23KitchenLayout';

export {
  STORY23_COURSE_ID,
  STORY23_EXTINGUISHER_STAND_ID,
  STORY23_GRID_STEP_DEV,
  STORY23_LEFT_KITCHEN_DEV,
  STORY23_MOVEMENT_BOUNDS_DEV,
  STORY23_PLATE_RETURN_ID,
  STORY23_RECIPE_IDS,
  STORY23_RIGHT_KITCHEN_DEV,
  STORY23_SERVICE_BASKET_DEV,
  STORY23_SERVICE_X_MOTION_DEV,
  STORY23_STATION_MODEL_TARGET_XZ_DEV,
  STORY23_VIEW_BOUNDS_DEV,
  type Story23StationZone
};

export const STORY23_EXTINGUISHER_STAND_LOCAL_XZ_DEV: readonly [number, number] = [-2.1, -2.1];
export const STORY23_EXTINGUISHER_STAND_XZ_DEV: readonly [number, number] = [
  Number((STORY23_RIGHT_KITCHEN_DEV.x + STORY23_EXTINGUISHER_STAND_LOCAL_XZ_DEV[0]).toFixed(4)),
  Number((STORY23_RIGHT_KITCHEN_DEV.z + STORY23_EXTINGUISHER_STAND_LOCAL_XZ_DEV[1]).toFixed(4))
];
export const STORY23_LEFT_BURNER_LOCAL_XZ_DEV: readonly [number, number] = [-1.6, 1.35];
export const STORY23_RIGHT_BURNER_LOCAL_XZ_DEV: readonly [number, number] = [0, -0.15];

const STATION_HALF = STORY23_GRID_STEP_DEV * 0.5;
const BURNER_HALF = 0.22;
const LEFT_HALF_X = STORY23_LEFT_KITCHEN_DEV.width * 0.5;
const LEFT_HALF_Z = STORY23_LEFT_KITCHEN_DEV.depth * 0.5;
const RIGHT_HALF_X = STORY23_RIGHT_KITCHEN_DEV.width * 0.5;
const RIGHT_HALF_Z = STORY23_RIGHT_KITCHEN_DEV.depth * 0.5;
// Keeps chefs cleanly on the plank deck while allowing close approach at z = 1.59 to reach shuttle z = 2.45.
const WALK_SKY_EDGE_INSET_DEV = 0.16;
const FLOOR_PLANK_LAND_INSET_DEV = 0.08;

export interface Story23LocalStationSpec {
  readonly stationId: string;
  readonly zone: Story23StationZone;
  readonly labelKo: string;
  readonly simKind: Kitchen34StationPlacement['simKind'];
  readonly equipmentKey: Kitchen34StationPlacement['equipmentKey'];
  readonly localX: number;
  readonly localZ: number;
  readonly workY: number;
  readonly rotationY?: number;
  readonly targetSpanX?: number;
  readonly colliderHalfX?: number;
  readonly colliderHalfZ?: number;
  readonly defaultCrateIngredientId?: string;
  readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
}

function localSpec(
  stationId: string,
  zone: Story23StationZone,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  localX: number,
  localZ: number,
  rotationY = 0,
  options?: {
    readonly targetSpanX?: number;
    readonly colliderHalfX?: number;
    readonly colliderHalfZ?: number;
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  }
): Story23LocalStationSpec {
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
    ...(options?.targetSpanX !== undefined ? { targetSpanX: options.targetSpanX } : {}),
    ...(options?.colliderHalfX !== undefined ? { colliderHalfX: options.colliderHalfX } : {}),
    ...(options?.colliderHalfZ !== undefined ? { colliderHalfZ: options.colliderHalfZ } : {}),
    ...(options?.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

/** Left fixed kitchen (`6x6`, center `(-3.5, -0.35)`): corner/crates/2-tile sink top, 2-tile serving + dirty return west, corner board SE. */
export const STORY23_LEFT_LOCAL_SPECS: readonly Story23LocalStationSpec[] = [
  localSpec('s23_left_nw_corner', 'left', '좌측 상단 작업대', 'counter', 'counter', -1.75, -1.75, 0),
  localSpec('s23_crate_pasta', 'left', '파스타 면 상자', 'ingredient_crate', 'crate', -1.05, -1.75, 0, {
    defaultCrateIngredientId: 'pasta'
  }),
  localSpec('s23_crate_mushroom', 'left', '버섯 상자', 'ingredient_crate', 'crate', -0.35, -1.75, 0, {
    defaultCrateIngredientId: 'mushroom'
  }),
  localSpec('s23_crate_beef', 'left', '소고기 상자', 'ingredient_crate', 'crate', 0.35, -1.75, 0, {
    defaultCrateIngredientId: 'beef'
  }),
  localSpec('s23_sink', 'left', '싱크대·건조대 (C 설거지)', 'sink', 'sink', 1.4, -1.75, 0, {
    targetSpanX: STORY23_GRID_STEP_DEV * 2,
    colliderHalfX: STORY23_GRID_STEP_DEV,
    colliderHalfZ: STATION_HALF
  }),
  localSpec('s23_serving', 'left', '배식대', 'serving_station', 'serving', -1.75, -0.7, Math.PI / 2, {
    targetSpanX: STORY23_GRID_STEP_DEV * 2,
    colliderHalfX: STATION_HALF,
    colliderHalfZ: STORY23_GRID_STEP_DEV
  }),
  localSpec(STORY23_PLATE_RETURN_ID, 'left', '접시 반환대', 'return_station', 'return', -1.75, 0.35, Math.PI / 2),
  localSpec('s23_left_board', 'left', '왼쪽 도마 (C 썰기)', 'chopping_board', 'chopping_board', 1.75, 1.75, Math.PI)
];

/** Right fixed kitchen (`7x7`, center `(3.15, -0.7)`): top U (extinguisher, 2 pans, blank, 2 pots, NE blank), 2 left plates, right arm (blank, 2 plates, trash, SE blank) & board. */
export const STORY23_RIGHT_LOCAL_SPECS: readonly Story23LocalStationSpec[] = [
  localSpec(
    STORY23_EXTINGUISHER_STAND_ID,
    'right',
    '소화기 거치대',
    'counter',
    'counter',
    STORY23_EXTINGUISHER_STAND_LOCAL_XZ_DEV[0],
    STORY23_EXTINGUISHER_STAND_LOCAL_XZ_DEV[1],
    0
  ),
  localSpec('s23_hob_pan_1', 'right', '팬 화구 1 (볶기)', 'hob', 'pan_hob', -1.4, -2.1, 0, {
    initialContainer: { containerId: 'pan_1', kind: 'pan' }
  }),
  localSpec('s23_hob_pan_2', 'right', '팬 화구 2 (볶기)', 'hob', 'pan_hob', -0.7, -2.1, 0, {
    initialContainer: { containerId: 'pan_2', kind: 'pan' }
  }),
  localSpec('s23_right_top_blank', 'right', '상단 빈 작업대', 'counter', 'counter', 0, -2.1, 0),
  localSpec('s23_hob_pot_1', 'right', '냄비 화구 1 (삶기)', 'hob', 'hob', 0.7, -2.1, 0, {
    initialContainer: { containerId: 'pot_1', kind: 'pot' }
  }),
  localSpec('s23_hob_pot_2', 'right', '냄비 화구 2 (삶기)', 'hob', 'hob', 1.4, -2.1, 0, {
    initialContainer: { containerId: 'pot_2', kind: 'pot' }
  }),
  localSpec('s23_right_ne_corner', 'right', '우측 상단 작업대', 'counter', 'counter', 2.1, -2.1, 0),

  // Left vertical arm: plate 1 & plate 2
  localSpec('s23_right_plate_1', 'right', '접시 작업대 1', 'counter', 'counter', -2.1, -1.4, Math.PI / 2, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  localSpec('s23_right_plate_2', 'right', '접시 작업대 2', 'counter', 'counter', -2.1, -0.7, Math.PI / 2, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  // Right vertical arm: upper blank, plate 3 & 4, trash, SE corner & bottom-right chopping board
  localSpec('s23_right_east_counter', 'right', '우측 작업대', 'counter', 'counter', 2.1, -1.4, -Math.PI / 2),
  localSpec('s23_right_plate_3', 'right', '접시 작업대 3', 'counter', 'counter', 2.1, -0.7, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  localSpec('s23_right_plate_4', 'right', '접시 작업대 4', 'counter', 'counter', 2.1, 0, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),
  localSpec('s23_trash', 'right', '쓰레기통 (폐기)', 'trash_bin', 'counter', 2.1, 0.7, -Math.PI / 2),
  localSpec('s23_right_se_counter', 'right', '우측 하단 놓기 작업대', 'counter', 'counter', 2.1, 1.4, Math.PI),
  localSpec('s23_right_board', 'right', '오른쪽 도마 (C 썰기)', 'chopping_board', 'chopping_board', 1.4, 1.4, Math.PI)
];

/** Moving service shuttle pass counters (`basket-local x = -1.05, -0.35, +0.35, +1.05`, `z = -1.05`). */
export const STORY23_SHUTTLE_LOCAL_SPECS: readonly Story23LocalStationSpec[] = [
  localSpec('s23_shuttle_1', 'shuttle', '이동 전달대 1', 'counter', 'counter', -1.05, -1.05, Math.PI),
  localSpec('s23_shuttle_2', 'shuttle', '이동 전달대 2', 'counter', 'counter', -0.35, -1.05, Math.PI),
  localSpec('s23_shuttle_3', 'shuttle', '이동 전달대 3', 'counter', 'counter', 0.35, -1.05, Math.PI),
  localSpec('s23_shuttle_4', 'shuttle', '이동 전달대 4', 'counter', 'counter', 1.05, -1.05, Math.PI)
];

function materializeSpec(
  spec: Story23LocalStationSpec,
  originX: number,
  originZ: number
): Kitchen34StationPlacement {
  const x = Number((originX + spec.localX).toFixed(4));
  const z = Number((originZ + spec.localZ).toFixed(4));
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

export function story23ShuttleStationsAt(shuttleX: number): Kitchen34StationPlacement[] {
  return STORY23_SHUTTLE_LOCAL_SPECS.map((s) =>
    materializeSpec(s, shuttleX, STORY23_SERVICE_BASKET_DEV.z)
  );
}

export function story23CourseInteractiveStationsAt(shuttleX: number): Kitchen34StationPlacement[] {
  return [
    ...STORY23_LEFT_LOCAL_SPECS.map((s) =>
      materializeSpec(s, STORY23_LEFT_KITCHEN_DEV.x, STORY23_LEFT_KITCHEN_DEV.z)
    ),
    ...STORY23_RIGHT_LOCAL_SPECS.map((s) =>
      materializeSpec(s, STORY23_RIGHT_KITCHEN_DEV.x, STORY23_RIGHT_KITCHEN_DEV.z)
    ),
    ...story23ShuttleStationsAt(shuttleX)
  ];
}

function specColliderBox(spec: Story23LocalStationSpec, originX: number, originZ: number): StaticBoxXZ {
  const cx = originX + spec.localX;
  const cz = originZ + spec.localZ;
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

export function story23CourseColliders(shuttleX: number): StaticBoxXZ[] {
  const boxes: StaticBoxXZ[] = [
    ...STORY23_LEFT_LOCAL_SPECS.map((s) =>
      specColliderBox(s, STORY23_LEFT_KITCHEN_DEV.x, STORY23_LEFT_KITCHEN_DEV.z)
    ),
    ...STORY23_RIGHT_LOCAL_SPECS.map((s) =>
      specColliderBox(s, STORY23_RIGHT_KITCHEN_DEV.x, STORY23_RIGHT_KITCHEN_DEV.z)
    ),
    ...STORY23_SHUTTLE_LOCAL_SPECS.map((s) =>
      specColliderBox(s, shuttleX, STORY23_SERVICE_BASKET_DEV.z)
    )
  ];

  // Hot-air balloon burner decorations are collision obstacles, distinct from cooking fires.
  boxes.push({
    id: 's23_left_burner',
    minX: Number((STORY23_LEFT_KITCHEN_DEV.x + STORY23_LEFT_BURNER_LOCAL_XZ_DEV[0] - BURNER_HALF).toFixed(4)),
    maxX: Number((STORY23_LEFT_KITCHEN_DEV.x + STORY23_LEFT_BURNER_LOCAL_XZ_DEV[0] + BURNER_HALF).toFixed(4)),
    minZ: Number((STORY23_LEFT_KITCHEN_DEV.z + STORY23_LEFT_BURNER_LOCAL_XZ_DEV[1] - BURNER_HALF).toFixed(4)),
    maxZ: Number((STORY23_LEFT_KITCHEN_DEV.z + STORY23_LEFT_BURNER_LOCAL_XZ_DEV[1] + BURNER_HALF).toFixed(4))
  });
  boxes.push({
    id: 's23_right_burner',
    minX: Number((STORY23_RIGHT_KITCHEN_DEV.x + STORY23_RIGHT_BURNER_LOCAL_XZ_DEV[0] - BURNER_HALF).toFixed(4)),
    maxX: Number((STORY23_RIGHT_KITCHEN_DEV.x + STORY23_RIGHT_BURNER_LOCAL_XZ_DEV[0] + BURNER_HALF).toFixed(4)),
    minZ: Number((STORY23_RIGHT_KITCHEN_DEV.z + STORY23_RIGHT_BURNER_LOCAL_XZ_DEV[1] - BURNER_HALF).toFixed(4)),
    maxZ: Number((STORY23_RIGHT_KITCHEN_DEV.z + STORY23_RIGHT_BURNER_LOCAL_XZ_DEV[1] + BURNER_HALF).toFixed(4))
  });
  return boxes;
}

function isInsideLeftPlanks(x: number, z: number, inset: number): boolean {
  return (
    Math.abs(x - STORY23_LEFT_KITCHEN_DEV.x) <= LEFT_HALF_X - inset &&
    Math.abs(z - STORY23_LEFT_KITCHEN_DEV.z) <= LEFT_HALF_Z - inset
  );
}

function isInsideRightPlanks(x: number, z: number, inset: number): boolean {
  return (
    Math.abs(x - STORY23_RIGHT_KITCHEN_DEV.x) <= RIGHT_HALF_X - inset &&
    Math.abs(z - STORY23_RIGHT_KITCHEN_DEV.z) <= RIGHT_HALF_Z - inset
  );
}

/**
 * Only the separated left and right fixed kitchens are walkable. Empty sky between/around them
 * and the moving guest service shuttle deck are strictly unwalkable (prevents crossing/dashing).
 */
export function isStory23CourseWalkable(x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return (
    isInsideLeftPlanks(x, z, WALK_SKY_EDGE_INSET_DEV) ||
    isInsideRightPlanks(x, z, WALK_SKY_EDGE_INSET_DEV)
  );
}

/**
 * Returns `'left' | 'right'` when a thrown ingredient lands on a fixed kitchen floor, or `null`
 * over empty sky / guest service deck so unreachable items fall through to abyss loss.
 */
export function sampleStory23FloorZone(x: number, z: number): 'left' | 'right' | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (isInsideLeftPlanks(x, z, FLOOR_PLANK_LAND_INSET_DEV)) return 'left';
  if (isInsideRightPlanks(x, z, FLOOR_PLANK_LAND_INSET_DEV)) return 'right';
  return null;
}

const LEFT_SPAWN_OFFSETS_DEV: ReadonlyArray<readonly [number, number]> = [
  [0, -0.85], // Upper-center open floor near mushroom/beef crates & sink (`00m05s` PNG)
  [-0.35, 0.55] // Open lower-center spot away from serving/return/left burner/board
];

const RIGHT_SPAWN_OFFSETS_DEV: ReadonlyArray<readonly [number, number]> = [
  [0.35, 0.7], // Open lower-center right of central burner (`00m05s` PNG)
  [-0.85, 0.7] // Open lower-left spot inside right kitchen away from plates & burner
];

function parseChefSlotIndex(actorId: string): number {
  const match = /(\d+)$/.exec(actorId);
  if (match) {
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1) return parsed - 1;
  }
  return 0;
}

/**
 * Splits spawned chefs evenly across left/right separated kitchens (`chef_1`/`chef_3` left,
 * `chef_2`/`chef_4` right) on open walkable tiles so 2..N co-op extension works cleanly.
 */
export function getStory23CourseSpawnPose(actorId: string): IslandPlanarPose {
  const slotIndex = parseChefSlotIndex(actorId);
  const sideIndex = Math.floor(slotIndex / 2);
  if (slotIndex % 2 === 0) {
    const offset = LEFT_SPAWN_OFFSETS_DEV[sideIndex % LEFT_SPAWN_OFFSETS_DEV.length];
    return {
      x: Number((STORY23_LEFT_KITCHEN_DEV.x + offset[0]).toFixed(4)),
      z: Number((STORY23_LEFT_KITCHEN_DEV.z + offset[1]).toFixed(4)),
      yaw: 0
    };
  }
  const offset = RIGHT_SPAWN_OFFSETS_DEV[sideIndex % RIGHT_SPAWN_OFFSETS_DEV.length];
  return {
    x: Number((STORY23_RIGHT_KITCHEN_DEV.x + offset[0]).toFixed(4)),
    z: Number((STORY23_RIGHT_KITCHEN_DEV.z + offset[1]).toFixed(4)),
    yaw: 0
  };
}
