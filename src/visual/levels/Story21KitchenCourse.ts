/**
 * Authored development course layout for Story 2-1 ("스토리 2-1 · 강 위의 튀김 주방"), consuming
 * shared dimensions and motion configs from `Story21KitchenLayout.ts`. Upper prep raft stations
 * translate along both X and Z with `prepPose`, while the cook raft stays anchored at `(0, 1.75)`.
 * All coordinates, water lip margins, and timings are `_DEV` values only — NOT retail measurements.
 */
import type { Vec3Tuple } from '../contracts-bridge';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import type { StaticBoxXZ } from '../movement/MovementController';
import type { IslandPlanarPose } from './IslandRiderTransport';
import {
  STORY21_COOK_RAFT_DEV,
  STORY21_COURSE_ID,
  STORY21_EXTINGUISHER_STAND_ID,
  STORY21_EXTINGUISHER_STAND_LOCAL_XZ_DEV,
  STORY21_EXTINGUISHER_STAND_XZ_DEV,
  STORY21_GRID_STEP_DEV,
  STORY21_MOVEMENT_BOUNDS_DEV,
  STORY21_PLATE_RETURN_ID,
  STORY21_PREP_RAFT_DEV,
  STORY21_PREP_X_MOTION_DEV,
  STORY21_PREP_Z_MOTION_DEV,
  STORY21_RECIPE_IDS,
  STORY21_STATION_MODEL_TARGET_XZ_DEV,
  STORY21_THROW_ROOM_CLAMP_XZ_DEV,
  STORY21_VIEW_BOUNDS_DEV,
  type Story21RaftZone
} from './Story21KitchenLayout';
import type { Story21RaftPoseXZ } from './Story21RiverMotion';

export {
  STORY21_COOK_RAFT_DEV,
  STORY21_COURSE_ID,
  STORY21_EXTINGUISHER_STAND_ID,
  STORY21_EXTINGUISHER_STAND_LOCAL_XZ_DEV,
  STORY21_EXTINGUISHER_STAND_XZ_DEV,
  STORY21_GRID_STEP_DEV,
  STORY21_MOVEMENT_BOUNDS_DEV,
  STORY21_PLATE_RETURN_ID,
  STORY21_PREP_RAFT_DEV,
  STORY21_PREP_X_MOTION_DEV,
  STORY21_PREP_Z_MOTION_DEV,
  STORY21_RECIPE_IDS,
  STORY21_STATION_MODEL_TARGET_XZ_DEV,
  STORY21_THROW_ROOM_CLAMP_XZ_DEV,
  STORY21_VIEW_BOUNDS_DEV,
  type Story21RaftZone
};

export const STORY21_RAFTS_GLB_URL_DEV = '/assets/astra/story21-river-rafts-v1.glb';

const STATION_HALF = STORY21_GRID_STEP_DEV * 0.5;
const PREP_HALF_X = STORY21_PREP_RAFT_DEV.width * 0.5;
const PREP_HALF_Z = STORY21_PREP_RAFT_DEV.depth * 0.5;
const COOK_HALF_X = STORY21_COOK_RAFT_DEV.width * 0.5;
const COOK_HALF_Z = STORY21_COOK_RAFT_DEV.depth * 0.5;
const WALK_WATER_EDGE_INSET_DEV = 0.22;
const PLANK_FLOOR_LAND_INSET_DEV = 0.08;

export interface Story21LocalStationSpec {
  readonly stationId: string;
  readonly zone: Story21RaftZone;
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
  zone: Story21RaftZone,
  labelKo: string,
  simKind: Kitchen34StationPlacement['simKind'],
  equipmentKey: Kitchen34StationPlacement['equipmentKey'],
  localX: number,
  localZ: number,
  rotationY = 0,
  options?: {
    readonly colliderHalfX?: number;
    readonly defaultCrateIngredientId?: string;
    readonly initialContainer?: Kitchen34StationPlacement['initialContainer'];
  }
): Story21LocalStationSpec {
  const workY =
    simKind === 'deep_fryer'
      ? 0.827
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
    ...(options?.defaultCrateIngredientId
      ? { defaultCrateIngredientId: options.defaultCrateIngredientId }
      : {}),
    ...(options?.initialContainer ? { initialContainer: options.initialContainer } : {})
  };
}

/** Upper moving prep raft (U-shaped 8-wide top + 2x2 side wings, open along +Z river side). */
export const STORY21_PREP_LOCAL_SPECS: readonly Story21LocalStationSpec[] = [
  localSpec('s21_prep_counter_1', 'prep', '작업대', 'counter', 'counter', -2.45, -0.7, 0),
  localSpec('s21_prep_counter_2', 'prep', '작업대', 'counter', 'counter', -1.75, -0.7, 0),
  localSpec('s21_board_1', 'prep', '도마 1 (C 썰기)', 'chopping_board', 'chopping_board', -1.05, -0.7, 0),
  localSpec('s21_prep_counter_3', 'prep', '작업대', 'counter', 'counter', -0.35, -0.7, 0),
  localSpec('s21_prep_counter_4', 'prep', '작업대', 'counter', 'counter', 0.35, -0.7, 0),
  localSpec('s21_board_2', 'prep', '도마 2 (C 썰기)', 'chopping_board', 'chopping_board', 1.05, -0.7, 0),
  localSpec('s21_prep_counter_5', 'prep', '작업대', 'counter', 'counter', 1.75, -0.7, 0),
  localSpec('s21_prep_counter_6', 'prep', '작업대', 'counter', 'counter', 2.45, -0.7, 0),
  localSpec('s21_prep_counter_w1', 'prep', '좌측 작업대 1', 'counter', 'counter', -2.45, 0, Math.PI / 2),
  localSpec('s21_prep_counter_w2', 'prep', '좌측 작업대 2', 'counter', 'counter', -2.45, 0.7, Math.PI / 2),
  localSpec('s21_prep_counter_e1', 'prep', '우측 작업대 1', 'counter', 'counter', 2.45, 0, -Math.PI / 2),
  localSpec('s21_prep_counter_e2', 'prep', '우측 작업대 2', 'counter', 'counter', 2.45, 0.7, -Math.PI / 2)
];

/** Lower fixed cook raft centered at `(0, 1.75)` (2 fryers, 2 crates, serving, return, 4 plates, trash, extinguisher stand). */
export const STORY21_COOK_LOCAL_SPECS: readonly Story21LocalStationSpec[] = [
  localSpec('s21_cook_corner_sw', 'cook', '작업대', 'counter', 'counter', -2.8, 1.05, Math.PI),
  localSpec('s21_fryer_1', 'cook', '튀김기 1 (자동 튀김)', 'deep_fryer', 'deep_fryer', -2.1, 1.05, Math.PI, {
    initialContainer: { containerId: 'fry_basket_1', kind: 'fry_basket' }
  }),
  localSpec('s21_crate_chicken', 'cook', '닭고기 상자', 'ingredient_crate', 'crate', -1.4, 1.05, Math.PI, {
    defaultCrateIngredientId: 'chicken'
  }),
  localSpec('s21_serving', 'cook', '배식대', 'serving_station', 'serving', -0.35, 1.05, Math.PI, {
    colliderHalfX: STORY21_GRID_STEP_DEV
  }),
  localSpec(STORY21_PLATE_RETURN_ID, 'cook', '깨끗한 접시 반환대', 'return_station', 'return', 0.7, 1.05, Math.PI),
  localSpec('s21_crate_potato', 'cook', '감자 상자', 'ingredient_crate', 'crate', 1.4, 1.05, Math.PI, {
    defaultCrateIngredientId: 'potato'
  }),
  localSpec('s21_fryer_2', 'cook', '튀김기 2 (자동 튀김)', 'deep_fryer', 'deep_fryer', 2.1, 1.05, Math.PI, {
    initialContainer: { containerId: 'fry_basket_2', kind: 'fry_basket' }
  }),
  localSpec('s21_cook_corner_se', 'cook', '작업대', 'counter', 'counter', 2.8, 1.05, Math.PI),

  // Left vertical bank (`localX = -2.8`, facing east)
  localSpec(
    STORY21_EXTINGUISHER_STAND_ID,
    'cook',
    '소화기 거치대',
    'counter',
    'counter',
    STORY21_EXTINGUISHER_STAND_LOCAL_XZ_DEV[0],
    STORY21_EXTINGUISHER_STAND_LOCAL_XZ_DEV[1],
    Math.PI / 2
  ),
  localSpec('s21_plate_counter_1', 'cook', '접시 작업대 1', 'counter', 'counter', -2.8, -0.35, Math.PI / 2, {
    initialContainer: { containerId: 'plate_1', kind: 'plate' }
  }),
  localSpec('s21_plate_counter_2', 'cook', '접시 작업대 2', 'counter', 'counter', -2.8, 0.35, Math.PI / 2, {
    initialContainer: { containerId: 'plate_2', kind: 'plate' }
  }),

  // Right vertical bank (`localX = +2.8`, facing west)
  localSpec('s21_plate_counter_3', 'cook', '접시 작업대 3', 'counter', 'counter', 2.8, -1.05, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_3', kind: 'plate' }
  }),
  localSpec('s21_plate_counter_4', 'cook', '접시 작업대 4', 'counter', 'counter', 2.8, -0.35, -Math.PI / 2, {
    initialContainer: { containerId: 'plate_4', kind: 'plate' }
  }),
  localSpec('s21_trash', 'cook', '쓰레기통 (폐기)', 'trash_bin', 'counter', 2.8, 0.35, -Math.PI / 2)
];

function materializeSpec(
  spec: Story21LocalStationSpec,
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

export function story21PrepStationsAt(prepPose: Story21RaftPoseXZ): Kitchen34StationPlacement[] {
  return STORY21_PREP_LOCAL_SPECS.map((s) => materializeSpec(s, prepPose.x, prepPose.z));
}

export function story21CookFixedStations(): Kitchen34StationPlacement[] {
  return STORY21_COOK_LOCAL_SPECS.map((s) =>
    materializeSpec(s, STORY21_COOK_RAFT_DEV.x, STORY21_COOK_RAFT_DEV.z)
  );
}

export function story21CourseInteractiveStationsAt(
  prepPose: Story21RaftPoseXZ
): Kitchen34StationPlacement[] {
  return [...story21CookFixedStations(), ...story21PrepStationsAt(prepPose)];
}

function specColliderBox(
  spec: Story21LocalStationSpec,
  originX: number,
  originZ: number
): StaticBoxXZ {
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

export function story21CourseColliders(prepPose: Story21RaftPoseXZ): StaticBoxXZ[] {
  return [
    ...STORY21_COOK_LOCAL_SPECS.map((s) =>
      specColliderBox(s, STORY21_COOK_RAFT_DEV.x, STORY21_COOK_RAFT_DEV.z)
    ),
    ...STORY21_PREP_LOCAL_SPECS.map((s) => specColliderBox(s, prepPose.x, prepPose.z))
  ];
}

export function isOnStory21PrepRaft(
  x: number,
  z: number,
  prepPose: Story21RaftPoseXZ,
  inset = WALK_WATER_EDGE_INSET_DEV
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return (
    Math.abs(x - prepPose.x) <= PREP_HALF_X - inset &&
    Math.abs(z - prepPose.z) <= PREP_HALF_Z - inset
  );
}

export function isOnStory21CookRaft(
  x: number,
  z: number,
  inset = WALK_WATER_EDGE_INSET_DEV
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return (
    Math.abs(x - STORY21_COOK_RAFT_DEV.x) <= COOK_HALF_X - inset &&
    Math.abs(z - STORY21_COOK_RAFT_DEV.z) <= COOK_HALF_Z - inset
  );
}

export function isOnStory21PrepFloorPlanks(
  x: number,
  z: number,
  prepPose: Story21RaftPoseXZ
): boolean {
  return isOnStory21PrepRaft(x, z, prepPose, PLANK_FLOOR_LAND_INSET_DEV);
}

export function isOnStory21CookFloorPlanks(x: number, z: number): boolean {
  return isOnStory21CookRaft(x, z, PLANK_FLOOR_LAND_INSET_DEV);
}

/** Disjoint river walkability: top chef stays on prep raft, bottom chef stays on cook raft (no walkable bridge). */
export function isStory21CourseWalkable(
  x: number,
  z: number,
  prepPose: Story21RaftPoseXZ
): boolean {
  return isOnStory21PrepRaft(x, z, prepPose) || isOnStory21CookRaft(x, z);
}

/** Upper chef starts below the right chopping board; lower chef starts left of serving pass. */
export function getStory21CourseSpawnPose(
  actorId: string,
  prepPose: Story21RaftPoseXZ
): IslandPlanarPose {
  if (actorId === 'chef_2') {
    return {
      x: STORY21_COOK_RAFT_DEV.x - 1.05,
      z: STORY21_COOK_RAFT_DEV.z - 0.15,
      yaw: 0
    };
  }
  return {
    x: prepPose.x + 1.05,
    z: prepPose.z + 0.25,
    yaw: 0
  };
}
